import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "@/lib/api";

function mockFetch(response: Response): void {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => response),
  );
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("api client", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("maps a handler error body to ApiError", async () => {
    mockFetch(
      jsonResponse(
        {
          error: "admin_local_only",
          message: "Provider key management is limited to loopback clients.",
        },
        403,
      ),
    );
    await expect(api.adminProviders()).rejects.toMatchObject({
      name: "ApiError",
      status: 403,
      code: "admin_local_only",
    });
  });

  it("raises a network ApiError when fetch rejects", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const error = await api.snapshot().catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("network_error");
    expect((error as ApiError).status).toBe(0);
  });

  it("sends the admin token only as a header, never in the body", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ providers: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await api.adminProviders("token-123");

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers["x-admin-token"]).toBe("token-123");
    expect(init.body).toBeUndefined();
  });

  it("posts the provider key in the request body without echoing it back", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ source: "ui", provider: null }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await api.saveProviderKey("twelvedata", "abcdef123456", true);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/admin/providers/twelvedata/key");
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual({ apiKey: "abcdef123456", remember: true });
    expect(JSON.stringify(result)).not.toContain("abcdef123456");
  });

  it("builds converter and history query strings", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ candles: [] }));
    vi.stubGlobal("fetch", fetchMock);

    await api.converter({ weight: 5, unit: "g", karat: 22, currency: "TRY" });
    await api.history("GRAM_ALTIN", "1M", "1h", "USD");

    const calls = fetchMock.mock.calls as unknown as Array<[string]>;
    expect(calls[0]?.[0]).toBe("/api/converter?weight=5&unit=g&karat=22&currency=TRY");
    expect(calls[1]?.[0]).toBe("/api/assets/GRAM_ALTIN/history?range=1M&interval=1h&currency=USD");
  });

  it("returns parsed JSON for successful responses", async () => {
    mockFetch(jsonResponse({ status: "ok", mode: "mock" }));
    await expect(api.health()).resolves.toEqual({ status: "ok", mode: "mock" });
  });
});
