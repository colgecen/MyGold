import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  DIAMOND_CERTIFICATES,
  DIAMOND_CLARITIES,
  DIAMOND_COLORS,
  DIAMOND_CUTS,
  DIAMOND_ORIGINS,
  diamondReferenceSchema,
  estimateDiamond,
  type DiamondEstimate,
  type DiamondInput,
} from "@mygold/shared";
import type { DiamondReference } from "@mygold/shared";
import { config } from "../config.js";
import { ConfigurationError } from "../lib/errors.js";
import { logger } from "../logger.js";

function ensureMultipliers(
  table: Record<string, number>,
  keys: readonly string[],
  label: string,
): void {
  const missing = keys.filter((key) => {
    const value = table[key];
    return typeof value !== "number" || !Number.isFinite(value) || value <= 0;
  });
  if (missing.length) {
    throw new ConfigurationError(
      `Diamond reference is missing ${label} multipliers: ${missing.join(", ")}`,
    );
  }
}

function validateReference(reference: DiamondReference): void {
  ensureMultipliers(reference.colorMultipliers, DIAMOND_COLORS, "color");
  ensureMultipliers(reference.clarityMultipliers, DIAMOND_CLARITIES, "clarity");
  ensureMultipliers(reference.cutMultipliers, DIAMOND_CUTS, "cut");
  ensureMultipliers(reference.certificateMultipliers, DIAMOND_CERTIFICATES, "certificate");
  ensureMultipliers(reference.originMultipliers, DIAMOND_ORIGINS, "origin");
  const bands = [...reference.caratBands].sort((a, b) => a.min - b.min);
  for (let i = 1; i < bands.length; i += 1) {
    const previous = bands[i - 1];
    const current = bands[i];
    if (previous && current && current.min < previous.max) {
      throw new ConfigurationError("Diamond carat bands must not overlap.");
    }
  }
}

export class DiamondService {
  private cached: DiamondReference | null = null;

  async load(force = false): Promise<DiamondReference> {
    if (this.cached && !force) return this.cached;
    const source = existsSync(config.diamondReferenceOverridePath)
      ? config.diamondReferenceOverridePath
      : config.diamondReferencePath;
    let raw: string;
    try {
      raw = await readFile(source, "utf8");
    } catch (error) {
      throw new ConfigurationError(`Diamond reference file could not be read: ${source}`, {
        cause: error,
      });
    }
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch (error) {
      throw new ConfigurationError(`Diamond reference file is not valid JSON: ${source}`, {
        cause: error,
      });
    }
    const result = diamondReferenceSchema.safeParse(parsedJson);
    if (!result.success) {
      throw new ConfigurationError(
        `Diamond reference file failed validation: ${result.error.issues
          .map((issue) => `${issue.path.join(".")} ${issue.message}`)
          .join("; ")}`,
      );
    }
    const reference = result.data as unknown as DiamondReference;
    validateReference(reference);
    this.cached = reference;
    logger.info(
      { version: reference.version, effectiveDate: reference.effectiveDate, source },
      "Diamond reference loaded",
    );
    return reference;
  }

  async estimate(input: DiamondInput, usdTry: number | null): Promise<DiamondEstimate> {
    const reference = await this.load();
    return estimateDiamond(input, reference, usdTry);
  }

  async save(reference: DiamondReference): Promise<DiamondReference> {
    const result = diamondReferenceSchema.safeParse(reference);
    if (!result.success) {
      throw new ConfigurationError(
        `Diamond reference failed validation: ${result.error.issues
          .map((issue) => `${issue.path.join(".")} ${issue.message}`)
          .join("; ")}`,
      );
    }
    const parsed = result.data as unknown as DiamondReference;
    validateReference(parsed);
    const target = config.diamondReferenceOverridePath;
    await mkdir(path.dirname(target), { recursive: true });
    const temp = `${target}.${process.pid}.tmp`;
    await writeFile(temp, `${JSON.stringify(parsed, null, 2)}\n`, { mode: 0o644 });
    await rename(temp, target);
    this.cached = parsed;
    logger.info({ version: parsed.version }, "Diamond reference updated");
    return parsed;
  }
}

export const diamondService = new DiamondService();
