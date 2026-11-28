import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SecretVault } from "./secrets.js";

describe("SecretVault", () => {
  let dir: string;
  let vault: SecretVault;
  const masterKey = randomBytes(32);

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "mygold-vault-"));
    vault = new SecretVault(path.join(dir, "secrets.enc"), masterKey);
    await vault.init();
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it("stores a key encrypted and never writes it in plaintext", async () => {
    await vault.set("twelvedata", "super-secret-key-value", true);
    const raw = await readFile(path.join(dir, "secrets.enc"), "utf8");
    expect(raw).not.toContain("super-secret-key-value");
    expect(vault.get("twelvedata")?.key).toBe("super-secret-key-value");
  });

  it("masks keys to the last four characters", async () => {
    await vault.set("goldapi", "abcdefgh1234", true);
    expect(vault.masked("goldapi")).toBe("••••1234");
  });

  it("loads stored keys in a fresh vault instance", async () => {
    await vault.set("metalsapi", "persisted-key-9999", true);
    const reloaded = new SecretVault(path.join(dir, "secrets.enc"), masterKey);
    await reloaded.init();
    expect(reloaded.get("metalsapi")?.key).toBe("persisted-key-9999");
  });

  it("keeps session-only keys out of the encrypted file", async () => {
    await vault.set("twelvedata", "session-only-key", false);
    const exists = await stat(path.join(dir, "secrets.enc")).catch(() => null);
    expect(exists).toBeNull();
    expect(vault.get("twelvedata")?.source).toBe("session");
  });

  it("removes stored keys", async () => {
    await vault.set("goldapi", "removable-key-0001", true);
    await vault.remove("goldapi");
    expect(vault.get("goldapi")).toBeNull();
  });

  it("fails to decrypt with a different master key", async () => {
    await vault.set("twelvedata", "another-secret-key", true);
    const other = new SecretVault(path.join(dir, "secrets.enc"), randomBytes(32));
    await expect(other.init()).rejects.toThrow(/master key/i);
  });
});
