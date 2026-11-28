import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";
import { chmod, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import type { ProviderId } from "@mygold/shared";
import { config } from "../config.js";
import { ConfigurationError } from "./errors.js";
import { logger } from "../logger.js";

interface EncryptedFile {
  version: 1;
  alg: "aes-256-gcm";
  iv: string;
  tag: string;
  data: string;
  updatedAt: number;
}

export type KeySource = "session" | "stored" | "env";

export interface ResolvedKey {
  key: string;
  source: KeySource;
}

const AAD = Buffer.from("mygold-secrets-v1", "utf8");

async function ensurePrivateDir(dir: string): Promise<void> {
  await mkdir(dir, { recursive: true, mode: 0o700 });
  try {
    await chmod(dir, 0o700);
  } catch {
    // Filesystems without POSIX permissions are tolerated.
  }
}

async function writePrivateFile(filePath: string, contents: string): Promise<void> {
  const dir = path.dirname(filePath);
  await ensurePrivateDir(dir);
  const tempPath = `${filePath}.${process.pid}.tmp`;
  await writeFile(tempPath, contents, { mode: 0o600 });
  await rename(tempPath, filePath);
  try {
    await chmod(filePath, 0o600);
  } catch {
    // Ignore permission errors on non-POSIX filesystems.
  }
}

export class SecretVault {
  private readonly sessionKeys = new Map<ProviderId, string>();
  private readonly storedKeys = new Map<ProviderId, string>();
  private masterKey: Buffer | null = null;
  private initialized = false;

  constructor(
    private readonly secretsPath = config.secretsPath,
    private readonly explicitMasterKey = config.masterKey,
  ) {}

  private get masterKeyPath(): string {
    return path.join(path.dirname(this.secretsPath), "master.key");
  }

  async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;
    const hasFile = existsSync(this.secretsPath);
    if (hasFile) {
      this.masterKey = await this.loadMasterKey();
      const entries = await this.readFile();
      for (const [providerId, key] of Object.entries(entries)) {
        this.storedKeys.set(providerId as ProviderId, key);
      }
    }
  }

  private async loadMasterKey(): Promise<Buffer> {
    if (this.explicitMasterKey) return this.explicitMasterKey;
    if (existsSync(this.masterKeyPath)) {
      const raw = (await readFile(this.masterKeyPath, "utf8")).trim();
      const decoded = Buffer.from(raw, "base64");
      if (decoded.length !== 32) {
        throw new ConfigurationError(
          `Local master key at ${this.masterKeyPath} is invalid. Set MYGOLD_MASTER_KEY instead.`,
        );
      }
      return decoded;
    }
    throw new ConfigurationError(
      "Encrypted provider keys exist but no master key is available. Set MYGOLD_MASTER_KEY.",
    );
  }

  private async ensureMasterKey(): Promise<Buffer> {
    if (this.masterKey) return this.masterKey;
    if (this.explicitMasterKey) {
      this.masterKey = this.explicitMasterKey;
      return this.masterKey;
    }
    if (existsSync(this.masterKeyPath)) {
      this.masterKey = await this.loadMasterKey();
      return this.masterKey;
    }
    const generated = randomBytes(32);
    await writePrivateFile(this.masterKeyPath, generated.toString("base64"));
    logger.warn(
      { path: this.masterKeyPath },
      "MYGOLD_MASTER_KEY is not set; generated a local master key. Set the environment variable for portable encrypted storage.",
    );
    this.masterKey = generated;
    return generated;
  }

  private async readFile(): Promise<Record<string, string>> {
    const raw = await readFile(this.secretsPath, "utf8");
    let parsed: EncryptedFile;
    try {
      parsed = JSON.parse(raw) as EncryptedFile;
    } catch {
      throw new ConfigurationError("Secrets file is not valid JSON.");
    }
    if (parsed.version !== 1 || parsed.alg !== "aes-256-gcm") {
      throw new ConfigurationError("Unsupported secrets file format.");
    }
    const key = this.masterKey;
    if (!key) throw new ConfigurationError("Master key is not loaded.");
    try {
      const decipher = createDecipheriv(
        "aes-256-gcm",
        key,
        Buffer.from(parsed.iv, "base64"),
      );
      decipher.setAAD(AAD);
      decipher.setAuthTag(Buffer.from(parsed.tag, "base64"));
      const plaintext = Buffer.concat([
        decipher.update(Buffer.from(parsed.data, "base64")),
        decipher.final(),
      ]);
      return JSON.parse(plaintext.toString("utf8")) as Record<string, string>;
    } catch (error) {
      throw new ConfigurationError(
        "Unable to decrypt the secrets file. The master key may be wrong.",
        { cause: error } as ErrorOptions,
      );
    }
  }

  private async persist(): Promise<void> {
    const key = await this.ensureMasterKey();
    const entries = Object.fromEntries(this.storedKeys.entries());
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", key, iv);
    cipher.setAAD(AAD);
    const data = Buffer.concat([
      cipher.update(JSON.stringify(entries), "utf8"),
      cipher.final(),
    ]);
    const payload: EncryptedFile = {
      version: 1,
      alg: "aes-256-gcm",
      iv: iv.toString("base64"),
      tag: cipher.getAuthTag().toString("base64"),
      data: data.toString("base64"),
      updatedAt: Date.now(),
    };
    await writePrivateFile(this.secretsPath, JSON.stringify(payload));
  }

  async set(providerId: ProviderId, apiKey: string, remember: boolean): Promise<KeySource> {
    const trimmed = apiKey.trim();
    if (!trimmed) throw new ConfigurationError("API key cannot be empty.");
    if (remember) {
      this.storedKeys.set(providerId, trimmed);
      this.sessionKeys.delete(providerId);
      await this.persist();
      return "stored";
    }
    this.sessionKeys.set(providerId, trimmed);
    return "session";
  }

  async remove(providerId: ProviderId): Promise<void> {
    const hadStored = this.storedKeys.delete(providerId);
    this.sessionKeys.delete(providerId);
    if (hadStored) await this.persist();
  }

  get(providerId: ProviderId): ResolvedKey | null {
    const session = this.sessionKeys.get(providerId);
    if (session) return { key: session, source: "session" };
    const stored = this.storedKeys.get(providerId);
    if (stored) return { key: stored, source: "stored" };
    return null;
  }

  masked(providerId: ProviderId): string | null {
    const key = this.get(providerId)?.key;
    if (!key) return null;
    if (key.length <= 4) return "••••";
    return `••••${key.slice(-4)}`;
  }

  hasSession(providerId: ProviderId): boolean {
    return this.sessionKeys.has(providerId);
  }

  hasStored(providerId: ProviderId): boolean {
    return this.storedKeys.has(providerId);
  }

  storedProviderIds(): ProviderId[] {
    return [...this.storedKeys.keys()];
  }
}

export const secretVault = new SecretVault();
