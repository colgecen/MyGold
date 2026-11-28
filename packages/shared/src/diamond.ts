import type {
  DiamondCertificate,
  DiamondClarity,
  DiamondColor,
  DiamondCut,
  DiamondEstimate,
  DiamondInput,
  DiamondOrigin,
  DiamondPriceRange,
  LocalizedText,
} from "./types.js";

export interface DiamondCaratBand {
  min: number;
  max: number;
  baseUsdPerCarat: number;
}

export interface DiamondReference {
  version: string;
  currency: "USD";
  effectiveDate: string;
  caratBands: DiamondCaratBand[];
  colorMultipliers: Record<DiamondColor, number>;
  clarityMultipliers: Record<DiamondClarity, number>;
  cutMultipliers: Record<DiamondCut, number>;
  certificateMultipliers: Record<DiamondCertificate, number>;
  originMultipliers: Record<DiamondOrigin, number>;
  rangePct: { low: number; high: number };
  methodology: LocalizedText;
}

export function findCaratBand(reference: DiamondReference, carat: number): DiamondCaratBand | null {
  for (const band of reference.caratBands) {
    if (carat >= band.min && carat < band.max) return band;
  }
  return null;
}

function multiplier<T extends string>(table: Record<T, number>, key: T): number {
  const value = table[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`Missing diamond multiplier for ${key}`);
  }
  return value;
}

export function estimateDiamond(
  input: DiamondInput,
  reference: DiamondReference,
  usdTry: number | null,
): DiamondEstimate {
  if (!Number.isFinite(input.carat) || input.carat <= 0) {
    throw new Error("Carat must be a positive number");
  }
  const band = findCaratBand(reference, input.carat);
  if (!band) throw new Error("No reference band for this carat");

  const factor =
    multiplier(reference.colorMultipliers, input.color) *
    multiplier(reference.clarityMultipliers, input.clarity) *
    multiplier(reference.cutMultipliers, input.cut) *
    multiplier(reference.certificateMultipliers, input.certificate) *
    multiplier(reference.originMultipliers, input.origin);

  const midPerCarat = band.baseUsdPerCarat * factor;
  const lowPerCarat = midPerCarat * (1 + reference.rangePct.low);
  const highPerCarat = midPerCarat * (1 + reference.rangePct.high);

  const perCarat: DiamondPriceRange = {
    low: lowPerCarat,
    mid: midPerCarat,
    high: highPerCarat,
  };
  const totalUsd: DiamondPriceRange = {
    low: lowPerCarat * input.carat,
    mid: midPerCarat * input.carat,
    high: highPerCarat * input.carat,
  };
  const totalTry: DiamondPriceRange | null =
    usdTry != null && Number.isFinite(usdTry) && usdTry > 0
      ? {
          low: totalUsd.low * usdTry,
          mid: totalUsd.mid * usdTry,
          high: totalUsd.high * usdTry,
        }
      : null;

  return {
    input,
    usdPerCarat: perCarat,
    totalUsd,
    totalTry,
    usdTry,
    referenceVersion: reference.version,
    methodology: reference.methodology,
    status: "estimated",
  };
}
