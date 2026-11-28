import {
  computeChangeAbs,
  computeChangePct,
  INTERVAL_SECONDS,
  RANGE_SECONDS,
} from "@mygold/shared";
import type { Candle, Interval, ProviderSymbol, Range } from "@mygold/shared";
import { fetchJson, parseUnixSeconds, toFiniteNumber } from "../lib/http.js";
import { ProviderError } from "../lib/errors.js";
import type { ProviderQuote, ProviderTestResult, QuoteProvider } from "./types.js";
import { SYMBOL_UNITS } from "./types.js";

const BASE_URL = "https://api.twelvedata.com";

const SYMBOL_MAP: Partial<Record<ProviderSymbol, string>> = {
  XAU_USD: "XAU/USD",
  XAG_USD: "XAG/USD",
  XPT_USD: "XPT/USD",
  XPD_USD: "XPD/USD",
  USD_TRY: "USD/TRY",
};

const INTERVAL_MAP: Record<Interval, string> = {
  "1m": "1min",
  "5m": "5min",
  "15m": "15min",
  "1h": "1h",
  "1d": "1day",
};

interface TwelveQuoteResponse {
  symbol?: string;
  price?: string | number;
  previous_close?: string | number;
  change?: string | number;
  percent_change?: string | number;
  timestamp?: string | number;
  status?: string;
  code?: number;
  message?: string;
}

interface TwelveSeriesResponse {
  values?: Array<{
    datetime?: string;
    open?: string;
    high?: string;
    low?: string;
    close?: string;
  }>;
  status?: string;
  code?: number;
  message?: string;
}

interface TwelveUsageResponse {
  current_usage?: number;
  plan_limit?: number;
  plan_category?: string;
  status?: string;
  code?: number;
  message?: string;
}

function parseTimestamp(value: unknown): number | null {
  const seconds = parseUnixSeconds(value);
  if (seconds != null) return seconds;
  if (typeof value === "string") {
    const parsed = Date.parse(value.includes("T") ? value : value.replace(" ", "T") + "Z");
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function parseSeriesTime(value: string): number | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const parsed = Date.parse(`${value}T00:00:00Z`);
    return Number.isFinite(parsed) ? parsed : null;
  }
  const normalized = value.includes("T") ? value : value.replace(" ", "T");
  const parsed = Date.parse(normalized.endsWith("Z") ? normalized : `${normalized}Z`);
  return Number.isFinite(parsed) ? parsed : null;
}

function providerError(providerId: string, payload: { code?: number; message?: string }): ProviderError {
  const code = payload.code ?? null;
  return new ProviderError(
    providerId,
    payload.message ?? "Twelve Data request failed",
    {
      retryable: code === 429 || (code != null && code >= 500),
      statusCode: code,
    },
  );
}

export class TwelveDataProvider implements QuoteProvider {
  readonly id = "twelvedata" as const;
  readonly requiresKey = true;

  supports(symbol: ProviderSymbol): boolean {
    return symbol in SYMBOL_MAP;
  }

  requestCost(symbols: ProviderSymbol[]): number {
    return symbols.length;
  }

  async fetchQuotes(symbols: ProviderSymbol[], apiKey: string): Promise<ProviderQuote[]> {
    if (!apiKey) throw new ProviderError(this.id, "API key is not configured", { retryable: false });
    const out: ProviderQuote[] = [];
    for (const symbol of symbols) {
      const providerSymbol = SYMBOL_MAP[symbol];
      if (!providerSymbol) continue;
      const url = `${BASE_URL}/quote?symbol=${encodeURIComponent(providerSymbol)}&apikey=${encodeURIComponent(apiKey)}`;
      const payload = await fetchJson<TwelveQuoteResponse>(this.id, url);
      if (payload.status === "error" || payload.code != null) {
        throw providerError(this.id, payload);
      }
      const price = toFiniteNumber(payload.price);
      if (price == null || price <= 0) {
        throw new ProviderError(this.id, `No price returned for ${symbol}`, {
          retryable: false,
        });
      }
      const previousClose = toFiniteNumber(payload.previous_close);
      const changePct =
        toFiniteNumber(payload.percent_change) ?? computeChangePct(price, previousClose);
      const changeAbs =
        toFiniteNumber(payload.change) ?? computeChangeAbs(price, previousClose);
      const timestamp = parseTimestamp(payload.timestamp) ?? Date.now();
      const meta = SYMBOL_UNITS[symbol];
      out.push({
        symbol,
        price,
        currency: meta.currency,
        unit: meta.unit,
        previousClose,
        changePct,
        changeAbs,
        timestamp,
        delaySeconds: 0,
        source: this.id,
        status: "live",
      });
    }
    return out;
  }

  async fetchHistory(
    symbol: ProviderSymbol,
    range: Range,
    interval: Interval,
    apiKey: string,
  ): Promise<Candle[] | null> {
    const providerSymbol = SYMBOL_MAP[symbol];
    if (!providerSymbol || !apiKey) return null;
    const wanted = Math.ceil(RANGE_SECONDS[range] / INTERVAL_SECONDS[interval]);
    const outputsize = Math.max(30, Math.min(5000, wanted + 5));
    const url =
      `${BASE_URL}/time_series?symbol=${encodeURIComponent(providerSymbol)}` +
      `&interval=${INTERVAL_MAP[interval]}&outputsize=${outputsize}` +
      `&apikey=${encodeURIComponent(apiKey)}`;
    const payload = await fetchJson<TwelveSeriesResponse>(this.id, url);
    if (payload.status === "error" || payload.code != null) {
      throw providerError(this.id, payload);
    }
    if (!payload.values?.length) return [];
    const byTime = new Map<number, Candle>();
    for (const row of payload.values) {
      if (!row.datetime) continue;
      const time = parseSeriesTime(row.datetime);
      const open = toFiniteNumber(row.open);
      const high = toFiniteNumber(row.high);
      const low = toFiniteNumber(row.low);
      const close = toFiniteNumber(row.close);
      if (time == null || open == null || high == null || low == null || close == null) {
        continue;
      }
      byTime.set(time, { time, open, high, low, close });
    }
    return [...byTime.values()].sort((a, b) => a.time - b.time);
  }

  async testKey(apiKey: string): Promise<ProviderTestResult> {
    const started = Date.now();
    const url = `${BASE_URL}/api_usage?apikey=${encodeURIComponent(apiKey)}`;
    const payload = await fetchJson<TwelveUsageResponse>(this.id, url, {
      timeoutMs: 8000,
    });
    if (payload.status === "error" || payload.code != null) {
      throw providerError(this.id, payload);
    }
    const latencyMs = Date.now() - started;
    return {
      ok: true,
      latencyMs,
      message: `Key accepted. Usage ${payload.current_usage ?? 0}/${payload.plan_limit ?? "?"}.`,
      plan: payload.plan_category ?? null,
    };
  }
}
