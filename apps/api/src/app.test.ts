import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { buildApp } from "./app.js";

const app = await buildApp();
afterAll(async () => {
  await app.close();
});

const diamondBody = {
  carat: 1,
  color: "D",
  clarity: "VVS1",
  cut: "Excellent",
  certificate: "GIA",
  origin: "natural",
};

describe("cors handling", () => {
  it("allows a configured origin and echoes it", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/api/market/snapshot",
      headers: { origin: "http://localhost:5173" },
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
  });

  it("does not fail a same-origin write from an unlisted host", async () => {
    const response = await app.inject({
      method: "POST",
      url: "/api/diamond/estimate",
      headers: { origin: "http://127.0.0.1:8080" },
      payload: diamondBody,
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("answers a preflight without granting an unknown origin", async () => {
    const response = await app.inject({
      method: "OPTIONS",
      url: "/api/market/snapshot",
      headers: {
        origin: "https://evil.example",
        "access-control-request-method": "GET",
      },
    });
    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });
});

describe("static client delivery", () => {
  it("serves the SPA shell and keeps API 404s as JSON when configured", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "mygold-static-"));
    await writeFile(path.join(dir, "index.html"), "<!doctype html><title>MyGold shell</title>");

    const staticApp = await buildApp({ staticDir: dir });
    try {
      const page = await staticApp.inject({
        method: "GET",
        url: "/compare",
        headers: { accept: "text/html,application/xhtml+xml" },
      });
      expect(page.statusCode).toBe(200);
      expect(page.body).toContain("MyGold shell");

      const root = await staticApp.inject({ method: "GET", url: "/" });
      expect(root.statusCode).toBe(200);
      expect(root.body).toContain("MyGold shell");

      const apiMiss = await staticApp.inject({ method: "GET", url: "/api/missing" });
      expect(apiMiss.statusCode).toBe(404);
      expect(apiMiss.json()).toMatchObject({ error: "not_found" });
    } finally {
      await staticApp.close();
    }
  });
});
