import { ProviderError } from "./errors.js";

export interface FetchOptions {
  timeoutMs?: number;
  headers?: Record<string, string>;
  method?: string;
  body?: string;
}

export async function fetchText(
  providerId: string,
  url: string,
  options: FetchOptions = {},
): Promise<string> {
  const timeoutMs = options.timeoutMs ?? 10_000;
  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      headers: {
        accept: "application/json, text/xml;q=0.9, */*;q=0.8",
        "user-agent": "MyGold/0.1 (+https://github.com/colgecen/MyGold)",
        ...options.headers,
      },
      body: options.body,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const aborted = error instanceof Error && error.name === "TimeoutError";
    throw new ProviderError(
      providerId,
      aborted ? `Request timed out after ${timeoutMs} ms` : "Network request failed",
      { retryable: true, cause: error },
    );
  }

  const text = await response.text();
  if (!response.ok) {
    throw new ProviderError(providerId, `Provider returned HTTP ${response.status}`, {
      retryable: response.status >= 500 || response.status === 429,
      statusCode: response.status,
    });
  }
  return text;
}

export async function fetchJson<T>(
  providerId: string,
  url: string,
  options: FetchOptions = {},
): Promise<T> {
  const text = await fetchText(providerId, url, options);
  try {
    return JSON.parse(text) as T;
  } catch (error) {
    throw new ProviderError(providerId, "Provider returned invalid JSON", {
      retryable: false,
      cause: error,
    });
  }
}

export function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export function parseUnixSeconds(value: unknown): number | null {
  const parsed = toFiniteNumber(value);
  if (parsed == null) return null;
  if (parsed > 10_000_000_000) return Math.floor(parsed / 1000) * 1000;
  if (parsed > 1_000_000_000) return Math.floor(parsed) * 1000;
  return null;
}
