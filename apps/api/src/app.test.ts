import { afterAll, describe, expect, it } from "vitest";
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
