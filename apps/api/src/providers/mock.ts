import {
  INTERVAL_SECONDS,
  RANGE_SECONDS,
  computeChangeAbs,
  computeChangePct,
} from "@mygold/shared";
import type { Candle, Interval, ProviderSymbol, Range } from "@mygold/shared";
import type { ProviderQuote, ProviderTestResult, QuoteProvider } from "./types.js";
import { SYMBOL_UNITS } from "./types.js";

const BASE_PRICES: Record<ProviderSymbol, number> = {
  XAU_USD: 4210,
  XAG_USD: 52.4,
  XPT_USD: 1385,
  XPD_USD: 1210,
  USD_TRY: 46.2,
  COPPER_USD_T: 11250,
  ALUMINUM_USD_T: 2860,
  NICKEL_USD_T: 17450,
  ZINC_USD_T: 3180,
};

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export class MockProvider implements QuoteProvider {
  readonly id = "mock" as const;
  readonly requiresKey = false;
  private readonly prices = new Map<ProviderSymbol, number>();
  private readonly previousClose = new Map<ProviderSymbol, number>();
  private readonly lastTick = new Map<ProviderSymbol, number>();

  constructor() {
    for (const [symbol, price] of Object.entries(BASE_PRICES) as Array<[ProviderSymbol, number]>) {
      this.prices.set(symbol, price);
      const offset = (hashString(symbol) % 2000) / 100_000 - 0.01;
      this.previousClose.set(symbol, price * (1 + offset));
      this.lastTick.set(symbol, Date.now());
    }
  }

  supports(symbol: ProviderSymbol): boolean {
    return symbol in BASE_PRICES;
  }

  requestCost(): number {
    return 0;
  }

  async fetchQuotes(symbols: ProviderSymbol[]): Promise<ProviderQuote[]> {
    const now = Date.now();
    const out: ProviderQuote[] = [];
    for (const symbol of symbols) {
      const price = this.advance(symbol, now);
      const previous = this.previousClose.get(symbol) ?? price;
      const meta = SYMBOL_UNITS[symbol];
      out.push({
        symbol,
        price,
        currency: meta.currency,
        unit: meta.unit,
        previousClose: previous,
        changePct: computeChangePct(price, previous),
        changeAbs: computeChangeAbs(price, previous),
        timestamp: now,
        delaySeconds: 0,
        source: "mock",
        status: "demo",
      });
    }
    return out;
  }

  private advance(symbol: ProviderSymbol, now: number): number {
    const current = this.prices.get(symbol) ?? BASE_PRICES[symbol];
    const last = this.lastTick.get(symbol) ?? now;
    const elapsed = Math.min(60_000, Math.max(0, now - last));
    const steps = Math.max(1, Math.round(elapsed / 5000));
    let next = current;
    const anchor = BASE_PRICES[symbol];
    for (let i = 0; i < steps; i += 1) {
      const shock = (Math.random() - 0.5) * 0.0006;
      const reversion = ((anchor - next) / anchor) * 0.02;
      next *= 1 + shock + reversion;
    }
    this.prices.set(symbol, next);
    this.lastTick.set(symbol, now);
    return next;
  }

  async fetchHistory(symbol: ProviderSymbol, range: Range, interval: Interval): Promise<Candle[]> {
    const now = Date.now();
    const intervalSeconds = INTERVAL_SECONDS[interval];
    const totalSeconds = Math.min(RANGE_SECONDS[range], 500 * intervalSeconds);
    const start = now - totalSeconds * 1000;
    const count = Math.max(2, Math.floor(totalSeconds / intervalSeconds));
    const current = this.prices.get(symbol) ?? BASE_PRICES[symbol];
    const previous = this.previousClose.get(symbol) ?? current;
    const random = mulberry32(hashString(`${symbol}:${range}:${interval}`));
    const phase = random() * Math.PI * 2;
    const days = Math.max(1, totalSeconds / 86_400);
    const swingAmp = 0.009 * Math.sqrt(days);
    // Shape the path in log space with three harmonics plus a small random
    // walk, then remove the residual drift linearly so the series lands on
    // today's price without a visible ramp at the right edge.
    const shape: number[] = [];
    let wander = 0;
    for (let i = 0; i < count; i += 1) {
      const progress = i / Math.max(1, count - 1);
      const wave =
        Math.sin(progress * Math.PI * 2 + phase) * 0.55 +
        Math.sin(progress * Math.PI * 5.3 + phase * 1.7) * 0.3 +
        Math.sin(progress * Math.PI * 11.9 + phase * 0.6) * 0.15;
      wander = wander * 0.94 + (random() - 0.5) * swingAmp * 0.35;
      shape.push(wave * swingAmp + wander);
    }
    const drift = Math.log(current / previous);
    const tail = shape[shape.length - 1] ?? 0;
    const values: number[] = [];
    for (let i = 0; i < count; i += 1) {
      const progress = i / Math.max(1, count - 1);
      const noise = (shape[i] ?? 0) - tail * progress;
      values.push(previous * Math.exp(drift * progress + noise));
    }
    values[values.length - 1] = current;
    const candles: Candle[] = [];
    for (let i = 0; i < values.length; i += 1) {
      const close = values[i] ?? current;
      const open = i === 0 ? previous : (values[i - 1] ?? close);
      const spread = Math.abs(close - open) + close * 0.0008;
      const time = Math.floor((start + i * intervalSeconds * 1000) / 1000);
      candles.push({
        time,
        open,
        high: Math.max(open, close) + spread * random(),
        low: Math.min(open, close) - spread * random(),
        close,
      });
    }
    return candles;
  }

  async testKey(): Promise<ProviderTestResult> {
    return {
      ok: true,
      latencyMs: 0,
      message: "Demo mode is always available.",
      plan: "demo",
    };
  }
}
