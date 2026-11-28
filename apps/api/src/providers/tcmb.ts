import type { ProviderSymbol } from "@mygold/shared";
import { fetchText, toFiniteNumber } from "../lib/http.js";
import { ProviderError } from "../lib/errors.js";
import type { ProviderQuote, ProviderTestResult, QuoteProvider } from "./types.js";

const TODAY_URL = "https://www.tcmb.gov.tr/kurlar/today.xml";

interface TcmbRate {
  price: number;
  publishedAt: number;
}

function parseTcmbXml(xml: string): TcmbRate | null {
  const dateMatch = xml.match(/Tarih="(\d{2})\.(\d{2})\.(\d{4})/);
  const block = xml.match(
    /<Currency[^>]*Kod="USD"[^>]*>([\s\S]*?)<\/Currency>/,
  );
  if (!block?.[1]) return null;
  const buying = toFiniteNumber(block[1].match(/<ForexBuying>([\d.]+)</)?.[1]);
  const selling = toFiniteNumber(block[1].match(/<ForexSelling>([\d.]+)</)?.[1]);
  const price = buying != null && selling != null ? (buying + selling) / 2 : (buying ?? selling);
  if (price == null || price <= 0) return null;
  let publishedAt = Date.now();
  if (dateMatch) {
    const [, day, month, year] = dateMatch;
    const parsed = Date.parse(`${year}-${month}-${day}T15:30:00+03:00`);
    if (Number.isFinite(parsed)) publishedAt = parsed;
  }
  return { price, publishedAt };
}

export class TcmbProvider implements QuoteProvider {
  readonly id = "tcmb" as const;
  readonly requiresKey = false;

  supports(symbol: ProviderSymbol): boolean {
    return symbol === "USD_TRY";
  }

  requestCost(): number {
    return 1;
  }

  async fetchQuotes(symbols: ProviderSymbol[]): Promise<ProviderQuote[]> {
    if (!symbols.includes("USD_TRY")) return [];
    const xml = await fetchText(this.id, TODAY_URL, { timeoutMs: 12_000 });
    const parsed = parseTcmbXml(xml);
    if (!parsed) {
      throw new ProviderError(this.id, "USD/TRY not found in TCMB feed", {
        retryable: false,
      });
    }
    const delaySeconds = Math.max(0, Math.floor((Date.now() - parsed.publishedAt) / 1000));
    return [
      {
        symbol: "USD_TRY",
        price: parsed.price,
        currency: "TRY",
        unit: "USD",
        previousClose: null,
        changePct: null,
        changeAbs: null,
        timestamp: parsed.publishedAt,
        delaySeconds,
        source: this.id,
        status: "delayed",
      },
    ];
  }

  async testKey(): Promise<ProviderTestResult> {
    const started = Date.now();
    const xml = await fetchText(this.id, TODAY_URL, { timeoutMs: 8000 });
    const parsed = parseTcmbXml(xml);
    if (!parsed) throw new ProviderError(this.id, "USD/TRY not found", { retryable: false });
    return {
      ok: true,
      latencyMs: Date.now() - started,
      message: `TCMB feed reachable. USD/TRY ${parsed.price.toFixed(4)}.`,
      plan: "official",
    };
  }
}
