import { existsSync } from "node:fs";
import path from "node:path";
import { config as loadEnv } from "dotenv";
import type { ProviderId } from "@mygold/shared";

for (const candidate of [
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), "../../.env"),
]) {
  if (existsSync(candidate)) loadEnv({ path: candidate });
}

function readString(name: string, fallback = ""): string {
  const value = process.env[name];
  return value == null || value.trim() === "" ? fallback : value.trim();
}

function readInt(name: string, fallback: number, min = 0): number {
  const raw = process.env[name];
  if (raw == null || raw.trim() === "") return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < min) return fallback;
  return parsed;
}

function readBool(name: string, fallback: boolean): boolean {
  const raw = process.env[name];
  if (raw == null) return fallback;
  return ["1", "true", "yes", "on"].includes(raw.trim().toLowerCase());
}

function parseMasterKey(raw: string): Buffer | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) return Buffer.from(trimmed, "hex");
  const decoded = Buffer.from(trimmed, "base64");
  if (decoded.length === 32) return decoded;
  throw new Error("MYGOLD_MASTER_KEY must be 32 bytes encoded as base64 or 64 hex characters.");
}

export type DataMode = "auto" | "mock" | "live";

const dataModeRaw = readString("DATA_MODE", "auto").toLowerCase();
const dataMode: DataMode = dataModeRaw === "mock" || dataModeRaw === "live" ? dataModeRaw : "auto";

export interface ProviderConfig {
  key: string;
  rpm: number;
  delaySeconds: number;
}

export interface AppConfig {
  nodeEnv: string;
  isProduction: boolean;
  port: number;
  host: string;
  corsOrigins: string[];
  dataMode: DataMode;
  pollIntervalMs: number;
  logLevel: string;
  trustProxy: boolean;
  adminToken: string;
  masterKey: Buffer | null;
  secretsPath: string;
  staticDir: string | null;
  diamondReferencePath: string;
  diamondReferenceOverridePath: string;
  providers: Record<Exclude<ProviderId, "mock">, ProviderConfig>;
}

const secretsPath = path.resolve(
  process.cwd(),
  readString("MYGOLD_SECRETS_PATH", "./data/secrets.enc"),
);

export const config: AppConfig = {
  nodeEnv: readString("NODE_ENV", "development"),
  isProduction: readString("NODE_ENV", "development") === "production",
  port: readInt("PORT", 3001, 1),
  host: readString("HOST", "127.0.0.1"),
  corsOrigins: readString("CORS_ORIGIN", "http://localhost:5173")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean),
  dataMode,
  pollIntervalMs: readInt("POLL_INTERVAL_MS", 5000, 1000),
  logLevel: readString("LOG_LEVEL", "info"),
  trustProxy: readBool("TRUST_PROXY", false),
  adminToken: readString("MYGOLD_ADMIN_TOKEN", ""),
  masterKey: parseMasterKey(readString("MYGOLD_MASTER_KEY", "")),
  secretsPath,
  staticDir: (() => {
    const raw = readString("MYGOLD_STATIC_DIR", "");
    return raw ? path.resolve(process.cwd(), raw) : null;
  })(),
  diamondReferencePath: path.resolve(
    process.cwd(),
    readString("MYGOLD_DIAMOND_REFERENCE", "./data/diamond-reference.json"),
  ),
  diamondReferenceOverridePath: path.resolve(
    process.cwd(),
    readString("MYGOLD_DIAMOND_REFERENCE_OVERRIDE", "./data/diamond-reference.override.json"),
  ),
  providers: {
    twelvedata: {
      key: readString("TWELVEDATA_API_KEY", ""),
      rpm: readInt("TWELVEDATA_RPM", 8, 1),
      delaySeconds: 0,
    },
    goldapi: {
      key: readString("GOLDAPI_API_KEY", ""),
      rpm: readInt("GOLDAPI_RPM", 5, 1),
      delaySeconds: 0,
    },
    metalsapi: {
      key: readString("METALSAPI_API_KEY", ""),
      rpm: readInt("METALSAPI_RPM", 5, 1),
      delaySeconds: readInt("METALSAPI_DELAY_SECONDS", 60, 0),
    },
    tcmb: {
      key: "",
      rpm: readInt("TCMB_RPM", 2, 1),
      delaySeconds: 0,
    },
  },
};

export const REQUIRES_KEY: Record<ProviderId, boolean> = {
  twelvedata: true,
  goldapi: true,
  metalsapi: true,
  tcmb: false,
  mock: false,
};

export function hasAnyProviderKey(): boolean {
  return (Object.keys(config.providers) as Array<keyof typeof config.providers>).some(
    (id) => config.providers[id].key.length > 0,
  );
}
