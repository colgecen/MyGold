import {
  ASSET_DEFINITIONS,
  MAX_SPARKLINE_POINTS,
  TROY_OUNCE_GRAMS,
  computeConnectionStatus,
  deriveAssetQuote,
  type AssetId,
  type AssetQuote,
  type MarketSnapshot,
  type ProviderHealth,
  type ProviderSymbol,
  type QuotesMessage,
  type ProviderStatusMessage,
} from "@mygold/shared";
import { config } from "../config.js";
import { logger } from "../logger.js";
import { providerRegistry } from "../providers/registry.js";
import type { ProviderQuote } from "../providers/types.js";
import type { TimedValue } from "@mygold/shared";

const POLLED_SYMBOLS: ProviderSymbol[] = [
  "XAU_USD",
  "XAG_USD",
  "XPT_USD",
  "XPD_USD",
  "USD_TRY",
  "COPPER_USD_T",
  "ALUMINUM_USD_T",
  "NICKEL_USD_T",
  "ZINC_USD_T",
];

const MAX_TICK_POINTS = 4000;

type TickListener = (message: QuotesMessage) => void;
type ProviderListener = (message: ProviderStatusMessage) => void;
type ResetListener = (snapshot: MarketSnapshot) => void;

export class MarketEngine {
  private readonly baseQuotes = new Map<ProviderSymbol, ProviderQuote>();
  private readonly assetQuotes = new Map<AssetId, AssetQuote>();
  private readonly sparklines = new Map<AssetId, number[]>();
  private readonly ticks = new Map<ProviderSymbol, TimedValue[]>();
  private readonly tickListeners = new Set<TickListener>();
  private readonly providerListeners = new Set<ProviderListener>();
  private readonly resetListeners = new Set<ResetListener>();
  private timer: NodeJS.Timeout | null = null;
  private polling = false;
  private stopped = true;
  private pollCount = 0;
  private lastPollAt: number | null = null;
  private lastPollError: string | null = null;
  private readonly startedAt = Date.now();

  async start(): Promise<void> {
    if (!this.stopped) return;
    await providerRegistry.init();
    this.stopped = false;
    providerRegistry.onChange(() => this.handleModeChange());
    logger.info(
      { mode: providerRegistry.getMode(), intervalMs: this.pollIntervalMs },
      "Market engine starting",
    );
    void this.poll();
    void this.seedDemoSparklines();
    this.schedule();
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private get pollIntervalMs(): number {
    return config.pollIntervalMs;
  }

  private schedule(): void {
    if (this.stopped) return;
    this.timer = setTimeout(() => {
      void this.poll().finally(() => this.schedule());
    }, this.pollIntervalMs);
  }

  private async poll(): Promise<void> {
    if (this.polling || this.stopped) return;
    this.polling = true;
    const now = Date.now();
    try {
      const fetched = await providerRegistry.fetchQuotes(POLLED_SYMBOLS);
      for (const [symbol, quote] of fetched) {
        this.baseQuotes.set(symbol, quote);
        this.pushTick(symbol, now, quote.price);
      }
      this.lastPollAt = now;
      this.lastPollError = null;
      this.recompute(now);
      this.broadcastTick(now);
      this.pollCount += 1;
      if (this.pollCount % 6 === 0) this.broadcastProviders();
    } catch (error) {
      this.lastPollError = error instanceof Error ? error.message : "Unknown poll error";
      logger.error({ err: this.lastPollError }, "Market poll failed");
      this.recompute(now);
      this.broadcastTick(now);
    } finally {
      this.polling = false;
    }
  }

  private pushTick(symbol: ProviderSymbol, timeMs: number, value: number): void {
    const list = this.ticks.get(symbol) ?? [];
    list.push({ time: timeMs, value });
    if (list.length > MAX_TICK_POINTS) {
      list.splice(0, list.length - MAX_TICK_POINTS);
    }
    this.ticks.set(symbol, list);
  }

  /**
   * The sparkline only grows one point per poll, so a fresh demo session would
   * show straight three-point diagonals for the first minutes. Mock history is
   * generated locally at no cost, so seed the column with real candle closes.
   * Live providers are left alone: prefetching nine history series would burn
   * the same quota the quotes need.
   */
  private async seedDemoSparklines(): Promise<void> {
    if (providerRegistry.getMode() !== "mock") return;
    const symbols = [...POLLED_SYMBOLS, "USD_TRY" as ProviderSymbol];
    const series = new Map<ProviderSymbol, number[]>();
    await Promise.all(
      [...new Set(symbols)].map(async (symbol) => {
        try {
          const result = await providerRegistry.fetchHistory(symbol, "1D", "15m");
          if (!result?.candles.length) return;
          series.set(
            symbol,
            result.candles.slice(-MAX_SPARKLINE_POINTS).map((candle) => candle.close),
          );
        } catch {
          // Seeding is cosmetic; a failure leaves the sparkline to fill naturally.
        }
      }),
    );
    const fx = series.get("USD_TRY");
    for (const asset of ASSET_DEFINITIONS) {
      const closes = series.get(asset.baseSymbol);
      if (!closes?.length) continue;
      const values =
        asset.id === "USD_TRY"
          ? closes
          : fx?.length === closes.length
            ? closes.map((close, index) => {
                const rate = fx[index] ?? fx[fx.length - 1] ?? 1;
                return asset.derivedFromFx ? (close * rate) / TROY_OUNCE_GRAMS : close * rate;
              })
            : null;
      if (!values || (this.sparklines.get(asset.id)?.length ?? 0) >= 2) continue;
      this.sparklines.set(asset.id, values);
    }
    this.recompute(Date.now());
    this.broadcastTick(Date.now());
  }

  private recompute(now: number): void {
    for (const asset of ASSET_DEFINITIONS) {
      const base = this.baseQuotes.get(asset.baseSymbol);
      const fx = asset.id === "USD_TRY" ? undefined : this.baseQuotes.get("USD_TRY");
      const existing = this.sparklines.get(asset.id) ?? [];
      const quote = deriveAssetQuote({
        assetId: asset.id,
        base,
        fx,
        sparkline: existing,
        now,
      });
      const value = quote.priceTry ?? quote.priceUsd;
      let sparkline = existing;
      if (value != null) {
        const last = sparkline[sparkline.length - 1];
        if (last == null || last !== value) {
          sparkline = [...sparkline, value];
        }
      } else {
        sparkline = [];
      }
      if (sparkline.length > MAX_SPARKLINE_POINTS) {
        sparkline = sparkline.slice(sparkline.length - MAX_SPARKLINE_POINTS);
      }
      this.sparklines.set(asset.id, sparkline);
      quote.sparkline = sparkline;
      this.assetQuotes.set(asset.id, quote);
    }
  }

  private handleModeChange(): void {
    this.baseQuotes.clear();
    this.assetQuotes.clear();
    this.sparklines.clear();
    this.ticks.clear();
    this.recompute(Date.now());
    const snapshot = this.getSnapshot();
    for (const listener of this.resetListeners) {
      try {
        listener(snapshot);
      } catch (error) {
        logger.warn({ err: error }, "Reset listener failed");
      }
    }
    this.broadcastProviders();
  }

  onTick(listener: TickListener): () => void {
    this.tickListeners.add(listener);
    return () => this.tickListeners.delete(listener);
  }

  onProviders(listener: ProviderListener): () => void {
    this.providerListeners.add(listener);
    return () => this.providerListeners.delete(listener);
  }

  onReset(listener: ResetListener): () => void {
    this.resetListeners.add(listener);
    return () => this.resetListeners.delete(listener);
  }

  private broadcastTick(now: number): void {
    const message: QuotesMessage = {
      type: "tick",
      serverTime: now,
      quotes: [...this.assetQuotes.values()],
    };
    for (const listener of this.tickListeners) {
      try {
        listener(message);
      } catch (error) {
        logger.warn({ err: error }, "Tick listener failed");
      }
    }
  }

  broadcastProviders(): void {
    const message: ProviderStatusMessage = {
      type: "provider_status",
      providers: this.publicProviders(),
    };
    for (const listener of this.providerListeners) {
      try {
        listener(message);
      } catch (error) {
        logger.warn({ err: error }, "Provider listener failed");
      }
    }
  }

  private publicProviders(): ProviderHealth[] {
    return providerRegistry.healthSnapshot().map((provider) => ({
      ...provider,
      maskedKey: null,
    }));
  }

  getSnapshot(): MarketSnapshot {
    const quotes: Partial<Record<AssetId, AssetQuote>> = {};
    for (const [assetId, quote] of this.assetQuotes) quotes[assetId] = quote;
    return {
      serverTime: Date.now(),
      connection: computeConnectionStatus([...this.assetQuotes.values()]),
      mode: providerRegistry.getMode(),
      quotes,
      providers: this.publicProviders(),
    };
  }

  getQuote(assetId: AssetId): AssetQuote | undefined {
    return this.assetQuotes.get(assetId);
  }

  getBaseQuote(symbol: ProviderSymbol): ProviderQuote | undefined {
    return this.baseQuotes.get(symbol);
  }

  getTickHistory(symbol: ProviderSymbol): readonly TimedValue[] {
    return this.ticks.get(symbol) ?? [];
  }

  getSparkline(assetId: AssetId): readonly number[] {
    return this.sparklines.get(assetId) ?? [];
  }

  getStatus(): {
    running: boolean;
    mode: "live" | "mock";
    lastPollAt: number | null;
    lastPollError: string | null;
    pollCount: number;
    uptimeMs: number;
    quoteCount: number;
  } {
    return {
      running: !this.stopped,
      mode: providerRegistry.getMode(),
      lastPollAt: this.lastPollAt,
      lastPollError: this.lastPollError,
      pollCount: this.pollCount,
      uptimeMs: Date.now() - this.startedAt,
      quoteCount: this.assetQuotes.size,
    };
  }
}

export const marketEngine = new MarketEngine();
