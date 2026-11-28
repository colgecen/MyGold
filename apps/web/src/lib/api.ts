import type {
  AdminProviderView,
  AssetId,
  ConverterResult,
  Currency,
  DiamondEstimate,
  DiamondInput,
  DiamondReference,
  HistoryResponse,
  Interval,
  MarketSnapshot,
  ProviderHealth,
  ProviderId,
  ProviderKeySource,
  Range,
} from "@mygold/shared";

const API_BASE = (import.meta.env.VITE_API_BASE ?? "").replace(/\/+$/, "");

export interface ProviderTestResponse {
  ok: boolean;
  latencyMs: number;
  message: string;
  plan: string | null;
  provider: AdminProviderView | null;
}

export interface ProviderKeyResponse {
  source: ProviderKeySource;
  provider: AdminProviderView | null;
}

export interface HealthResponse {
  status: "ok" | "degraded" | "down";
  mode: "live" | "mock";
  uptimeMs: number;
  lastPollAt: number | null;
  lastPollError: string | null;
  pollCount: number;
  providers: Array<{
    providerId: ProviderId;
    status: ProviderHealth["status"];
    circuitState: ProviderHealth["circuitState"];
    configured: boolean;
    lastSuccessAt: number | null;
    lastErrorAt: number | null;
    latencyMs: number | null;
  }>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  token?: string;
  signal?: AbortSignal;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { accept: "application/json" };
  if (options.body !== undefined) headers["content-type"] = "application/json";
  if (options.token) headers["x-admin-token"] = options.token;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "network_error", "The MyGold API could not be reached.");
  }

  const contentType = response.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json")
    ? ((await response.json()) as Record<string, unknown>)
    : null;

  if (!response.ok) {
    const code =
      payload && typeof payload.error === "string" ? payload.error : `http_${response.status}`;
    const message =
      payload && typeof payload.message === "string"
        ? payload.message
        : `Request failed with status ${response.status}.`;
    throw new ApiError(response.status, code, message, payload?.details);
  }
  return payload as T;
}

export const api = {
  snapshot: (signal?: AbortSignal) => request<MarketSnapshot>("/api/market/snapshot", { signal }),

  providers: (signal?: AbortSignal) => request<ProviderHealth[]>("/api/providers", { signal }),

  health: (signal?: AbortSignal) => request<HealthResponse>("/api/health", { signal }),

  history: (
    assetId: AssetId,
    range: Range,
    interval: Interval,
    currency: Currency,
    signal?: AbortSignal,
  ) =>
    request<HistoryResponse>(
      `/api/assets/${assetId}/history?range=${range}&interval=${interval}&currency=${currency}`,
      { signal },
    ),

  diamondReference: (signal?: AbortSignal) =>
    request<DiamondReference>("/api/diamond/reference", { signal }),

  estimateDiamond: (input: DiamondInput, signal?: AbortSignal) =>
    request<DiamondEstimate>("/api/diamond/estimate", {
      method: "POST",
      body: input,
      signal,
    }),

  converter: (
    params: { weight: number; unit: string; karat: number; currency: Currency },
    signal?: AbortSignal,
  ) =>
    request<ConverterResult>(
      `/api/converter?weight=${params.weight}&unit=${params.unit}&karat=${params.karat}&currency=${params.currency}`,
      { signal },
    ),

  adminProviders: (token?: string, signal?: AbortSignal) =>
    request<{ providers: AdminProviderView[] }>("/api/admin/providers", { token, signal }),

  saveProviderKey: (providerId: ProviderId, apiKey: string, remember: boolean, token?: string) =>
    request<ProviderKeyResponse>(`/api/admin/providers/${providerId}/key`, {
      method: "PUT",
      body: { apiKey, remember },
      token,
    }),

  deleteProviderKey: (providerId: ProviderId, token?: string) =>
    request<{ removed: boolean; provider: AdminProviderView | null }>(
      `/api/admin/providers/${providerId}/key`,
      { method: "DELETE", token },
    ),

  testProvider: (providerId: ProviderId, apiKey: string | undefined, token?: string) =>
    request<ProviderTestResponse>(`/api/admin/providers/${providerId}/test`, {
      method: "POST",
      body: apiKey ? { apiKey } : {},
      token,
    }),

  refreshProviders: (token?: string) =>
    request<{ refreshed: boolean; providers: AdminProviderView[] }>(
      "/api/admin/providers/refresh",
      { method: "POST", token },
    ),
};
