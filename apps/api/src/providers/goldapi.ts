import {
  computeChangeAbs,
  computeChangePct,
} from "@mygold/shared";
import type { ProviderSymbol } from "@mygold/shared";
import { fetchJson, parseUnixSeconds, toFiniteNumber } from "../lib/http.js";
import { ProviderError } from "../lib/errors.js";
import type { ProviderQuote, ProviderTestResult, QuoteProvider } from "./types.js";
import { SYMBOL_UNITS } from "./types.js";

const BASE_URL = "https://www.goldapi.io/api";

const SYMBOL_MAP: Partial<Record<ProviderSymbol, string>> = {
  XAU_USD: "XAU/USD",
  XAG_USD: "XAG/USD",
  XPT_USD: "XPT/USD",
  XPD_USD: "XPD/USD",
};

interface GoldApiResponse {
  price?: number;
  prev_close_price?: number;
  ch?: number;
  chp?: number;
  timestamp?: number;
  metal?: string;
  currency?: string;
  error?: string;
}

export class GoldApiProvider implements QuoteProvider {
  readonly id = "goldapi" as const;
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
      const path = SYMBOL_MAP[symbol];
      if (!path) continue;
      const payload = await fetchJson<GoldApiResponse>(this.id, `${BASE_URL}/${path}`, {
        headers: { "x-access-token": apiKey },
      });
      if (payload.error) {
        throw new ProviderError(this.id, payload.error, {
          retryable: /rate|limit|quota/i.test(payload.error),
        });
      }
      const price = toFiniteNumber(payload.price);
      if (price == null || price <= 0) {
        throw new ProviderError(this.id, `No price returned for ${symbol}`, {
          retryable: false,
        });
      }
      const previousClose = toFiniteNumber(payload.prev_close_price);
      const changePct =
        toFiniteNumber(payload.chp) ?? computeChangePct(price, previousClose);
      const changeAbs =
        toFiniteNumber(payload.ch) ?? computeChangeAbs(price, previousClose);
      const timestamp = parseUnixSeconds(payload.timestamp) ?? Date.now();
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

  async testKey(apiKey: string): Promise<ProviderTestResult> {
    const started = Date.now();
    const payload = await fetchJson<GoldApiResponse>(this.id, `${BASE_URL}/XAU/USD`, {
      headers: { "x-access-token": apiKey },
      timeoutMs: 8000,
    });
    if (payload.error || payload.price == null) {
      throw new ProviderError(this.id, payload.error ?? "Key test failed", {
        retryable: false,
      });
    }
    return {
      ok: true,
      latencyMs: Date.now() - started,
      message: "Key accepted. Gold spot response received.",
      plan: null,
    };
  }
}
