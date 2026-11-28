import type { ProviderSymbol } from "@mygold/shared";
import { fetchJson, parseUnixSeconds, toFiniteNumber } from "../lib/http.js";
import { ProviderError } from "../lib/errors.js";
import type { ProviderQuote, ProviderTestResult, QuoteProvider } from "./types.js";
import { SYMBOL_UNITS } from "./types.js";

const BASE_URL = "https://metals-api.com/api";

const SYMBOL_MAP: Partial<Record<ProviderSymbol, string>> = {
  COPPER_USD_T: "COPPER",
  ALUMINUM_USD_T: "ALUMINUM",
  NICKEL_USD_T: "NICKEL",
  ZINC_USD_T: "ZINC",
};

interface MetalsApiResponse {
  success?: boolean;
  timestamp?: number;
  base?: string;
  date?: string;
  unit?: string;
  rates?: Record<string, number>;
  error?: { code?: number; type?: string; info?: string };
}

export class MetalsApiProvider implements QuoteProvider {
  readonly id = "metalsapi" as const;
  readonly requiresKey = true;

  constructor(private readonly delaySeconds: number) {}

  supports(symbol: ProviderSymbol): boolean {
    return symbol in SYMBOL_MAP;
  }

  requestCost(): number {
    return 1;
  }

  async fetchQuotes(symbols: ProviderSymbol[], apiKey: string): Promise<ProviderQuote[]> {
    if (!apiKey) throw new ProviderError(this.id, "API key is not configured", { retryable: false });
    const requested = symbols
      .map((symbol) => ({ symbol, apiSymbol: SYMBOL_MAP[symbol] }))
      .filter((entry): entry is { symbol: ProviderSymbol; apiSymbol: string } =>
        Boolean(entry.apiSymbol),
      );
    if (!requested.length) return [];
    const list = requested.map((entry) => entry.apiSymbol).join(",");
    const url =
      `${BASE_URL}/latest?access_key=${encodeURIComponent(apiKey)}` +
      `&base=USD&symbols=${encodeURIComponent(list)}`;
    const payload = await fetchJson<MetalsApiResponse>(this.id, url);
    if (payload.success === false || payload.error) {
      const message = payload.error?.info ?? "Metals-API request failed";
      throw new ProviderError(this.id, message, {
        retryable: /rate|limit|quota|busy/i.test(message),
        statusCode: payload.error?.code ?? null,
      });
    }
    const rates = payload.rates ?? {};
    const timestamp = parseUnixSeconds(payload.timestamp) ?? Date.now();
    const out: ProviderQuote[] = [];
    for (const { symbol, apiSymbol } of requested) {
      const rate = toFiniteNumber(rates[apiSymbol]);
      if (rate == null || rate <= 0) continue;
      const price = rate < 1 ? 1 / rate : rate;
      if (!Number.isFinite(price) || price <= 0) continue;
      const meta = SYMBOL_UNITS[symbol];
      out.push({
        symbol,
        price,
        currency: meta.currency,
        unit: meta.unit,
        previousClose: null,
        changePct: null,
        changeAbs: null,
        timestamp,
        delaySeconds: this.delaySeconds,
        source: this.id,
        status: "delayed",
      });
    }
    if (!out.length) {
      throw new ProviderError(this.id, "No industrial metal rates returned", {
        retryable: false,
      });
    }
    return out;
  }

  async testKey(apiKey: string): Promise<ProviderTestResult> {
    const started = Date.now();
    const url =
      `${BASE_URL}/latest?access_key=${encodeURIComponent(apiKey)}` +
      "&base=USD&symbols=COPPER";
    const payload = await fetchJson<MetalsApiResponse>(this.id, url, { timeoutMs: 8000 });
    if (payload.success === false || payload.error) {
      throw new ProviderError(this.id, payload.error?.info ?? "Key test failed", {
        retryable: false,
      });
    }
    return {
      ok: true,
      latencyMs: Date.now() - started,
      message: `Key accepted. Unit reported by provider: ${payload.unit ?? "n/a"}.`,
      plan: null,
    };
  }
}
