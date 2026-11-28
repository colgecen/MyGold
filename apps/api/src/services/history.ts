import {
  DELAY_AFTER_MS,
  INTERVAL_SECONDS,
  MAX_CHART_POINTS,
  STALE_AFTER_MS,
  TROY_OUNCE_GRAMS,
  applyRealtimeTick,
  combineStatus,
  convertCandlesToTry,
  downsampleCandles,
  getAsset,
  getRangeStartSeconds,
  type AssetId,
  type Candle,
  type Currency,
  type DataStatus,
  type HistoryResponse,
  type Interval,
  type LocalizedText,
  type ProviderId,
  type ProviderSymbol,
  type Range,
} from "@mygold/shared";
import { MemoryCache } from "../lib/cache.js";
import { providerRegistry } from "../providers/registry.js";
import { marketEngine } from "./market.js";

interface CandleSet {
  candles: Candle[];
  source: ProviderId;
  status: DataStatus;
  delaySeconds: number;
  note?: LocalizedText;
}

interface CachedCandles {
  candles: Candle[];
  source: ProviderId;
  fetchedAt: number;
}

const SESSION_NOTE: LocalizedText = {
  tr: "Geçmiş sağlayıcıdan alınamadı; grafik yalnızca bu oturumda toplanan fiyatları gösterir.",
  en: "History could not be loaded from the provider; the chart only shows prices collected in this session.",
};

const FX_HISTORY_NOTE: LocalizedText = {
  tr: "TL geçmişi için USD/TRY geçmişi gerekir. Bugünkü kur geçmişe uygulanmaz.",
  en: "TL history requires historical USD/TRY data. Today's rate is never applied to the past.",
};

const USD_TRY_NOTE: LocalizedText = {
  tr: "USD/TRY bir kur olduğu için grafik her zaman TL cinsinden gösterilir.",
  en: "USD/TRY is an exchange rate, so the chart is always shown in TRY.",
};

export class HistoryService {
  private readonly cache = new MemoryCache<CachedCandles>(5 * 60_000);

  async getHistory(
    assetId: AssetId,
    range: Range,
    interval: Interval,
    currency: Currency,
  ): Promise<HistoryResponse> {
    const asset = getAsset(assetId);
    const now = Date.now();
    const baseSet = await this.getCandles(asset.baseSymbol, range, interval, now);

    if (assetId === "USD_TRY") {
      return this.buildResponse({
        assetId,
        range,
        interval,
        currency: "TRY",
        set: baseSet,
        note: currency === "USD" ? USD_TRY_NOTE : baseSet.note,
      });
    }

    if (currency === "USD") {
      let candles = baseSet.candles;
      if (asset.derivedFromFx) {
        candles = candles.map((candle) => ({
          time: candle.time,
          open: candle.open / TROY_OUNCE_GRAMS,
          high: candle.high / TROY_OUNCE_GRAMS,
          low: candle.low / TROY_OUNCE_GRAMS,
          close: candle.close / TROY_OUNCE_GRAMS,
        }));
      }
      const set: CandleSet = { ...baseSet, candles };
      return this.buildResponse({
        assetId,
        range,
        interval,
        currency,
        set,
        note: set.note,
      });
    }

    const fxSet = await this.getCandles("USD_TRY", range, interval, now);
    if (!baseSet.candles.length || !fxSet.candles.length) {
      return {
        assetId,
        range,
        interval,
        currency: "TRY",
        candles: [],
        source: baseSet.source,
        status: "unavailable",
        delaySeconds: Math.max(baseSet.delaySeconds, fxSet.delaySeconds),
        lastUpdated: 0,
        convertedWithFx: false,
        note: baseSet.candles.length ? FX_HISTORY_NOTE : (baseSet.note ?? FX_HISTORY_NOTE),
      };
    }

    const converted = convertCandlesToTry(
      baseSet.candles,
      fxSet.candles,
      asset.derivedFromFx ? TROY_OUNCE_GRAMS : 1,
    );
    if (!converted.length) {
      return {
        assetId,
        range,
        interval,
        currency: "TRY",
        candles: [],
        source: baseSet.source,
        status: "unavailable",
        delaySeconds: Math.max(baseSet.delaySeconds, fxSet.delaySeconds),
        lastUpdated: 0,
        convertedWithFx: true,
        note: FX_HISTORY_NOTE,
      };
    }

    const status = combineStatus(baseSet.status, fxSet.status);
    const set: CandleSet = {
      candles: converted,
      source: baseSet.source,
      status,
      delaySeconds: Math.max(baseSet.delaySeconds, fxSet.delaySeconds),
      note: baseSet.note,
    };
    return this.buildResponse({
      assetId,
      range,
      interval,
      currency: "TRY",
      set,
      convertedWithFx: true,
      note: set.note,
    });
  }

  private buildResponse(input: {
    assetId: AssetId;
    range: Range;
    interval: Interval;
    currency: Currency;
    set: CandleSet;
    convertedWithFx?: boolean;
    note?: LocalizedText;
  }): HistoryResponse {
    const quote = marketEngine.getQuote(input.assetId);
    let candles = input.set.candles;
    if (candles.length > 1 && quote) {
      const price = input.currency === "TRY" ? quote.priceTry : quote.priceUsd;
      if (price != null && Number.isFinite(price)) {
        candles = applyRealtimeTick(candles, price, Date.now(), INTERVAL_SECONDS[input.interval]);
      }
    }
    candles = downsampleCandles(candles, MAX_CHART_POINTS);
    let status = input.set.status;
    if (!candles.length) status = "unavailable";
    if (input.range === "1D" && candles.length) {
      const last = candles[candles.length - 1];
      if (last) {
        const age = Date.now() - (last.time + INTERVAL_SECONDS[input.interval]) * 1000;
        if (age > STALE_AFTER_MS) status = combineStatus(status, "stale");
        else if (age > DELAY_AFTER_MS) status = combineStatus(status, "delayed");
      }
    }
    if (quote?.status === "demo" && candles.length) status = "demo";
    return {
      assetId: input.assetId,
      range: input.range,
      interval: input.interval,
      currency: input.currency,
      candles,
      source: input.set.source,
      status,
      delaySeconds: input.set.delaySeconds,
      lastUpdated: candles.length ? (candles[candles.length - 1]?.time ?? 0) * 1000 : 0,
      convertedWithFx: input.convertedWithFx ?? false,
      ...(input.note ? { note: input.note } : {}),
    };
  }

  private async getCandles(
    symbol: ProviderSymbol,
    range: Range,
    interval: Interval,
    now: number,
  ): Promise<CandleSet> {
    const cacheKey = `${symbol}:${range}:${interval}`;
    const cached = this.cache.get(cacheKey, now);
    if (cached) {
      return this.describeRemote(cached, range, interval, now);
    }

    let remote: { candles: Candle[]; source: ProviderId } | null = null;
    try {
      remote = await providerRegistry.fetchHistory(symbol, range, interval);
    } catch {
      remote = null;
    }

    if (remote && remote.candles.length) {
      const ttl =
        remote.source === "mock"
          ? 30_000
          : range === "1D"
            ? 60_000
            : range === "5D"
              ? 120_000
              : 10 * 60_000;
      this.cache.set(cacheKey, { ...remote, fetchedAt: now }, ttl);
      return this.describeRemote({ ...remote, fetchedAt: now }, range, interval, now);
    }

    return this.fromTicks(symbol, range, interval, now);
  }

  private describeRemote(
    cached: CachedCandles,
    range: Range,
    interval: Interval,
    now: number,
  ): CandleSet {
    const health = providerRegistry
      .healthSnapshot()
      .find((provider) => provider.providerId === cached.source);
    const delaySeconds = health?.delaySeconds ?? 0;
    let status: DataStatus;
    if (cached.source === "mock") status = "demo";
    else if (cached.source === "metalsapi" || cached.source === "tcmb" || delaySeconds >= 30) {
      status = "delayed";
    } else {
      status = "live";
    }
    const last = cached.candles[cached.candles.length - 1];
    if (range === "1D" && last) {
      const age = now - (last.time + INTERVAL_SECONDS[interval]) * 1000;
      if (age > STALE_AFTER_MS) status = "stale";
      else if (age > DELAY_AFTER_MS) status = "delayed";
    }
    return {
      candles: cached.candles,
      source: cached.source,
      status,
      delaySeconds,
    };
  }

  private fromTicks(
    symbol: ProviderSymbol,
    range: Range,
    interval: Interval,
    now: number,
  ): CandleSet {
    const ticks = marketEngine.getTickHistory(symbol);
    const bucket = INTERVAL_SECONDS[interval];
    const startSeconds = getRangeStartSeconds(range, Math.floor(now / 1000));
    const map = new Map<number, Candle>();
    for (const tick of ticks) {
      const seconds = Math.floor(tick.time / 1000);
      if (seconds < startSeconds) continue;
      const time = Math.floor(seconds / bucket) * bucket;
      const existing = map.get(time);
      if (!existing) {
        map.set(time, {
          time,
          open: tick.value,
          high: tick.value,
          low: tick.value,
          close: tick.value,
        });
      } else {
        existing.high = Math.max(existing.high, tick.value);
        existing.low = Math.min(existing.low, tick.value);
        existing.close = tick.value;
      }
    }
    const candles = [...map.values()].sort((a, b) => a.time - b.time);
    const base = marketEngine.getBaseQuote(symbol);
    const source = base?.source ?? "mock";
    const status: DataStatus = candles.length ? (base?.status ?? "unavailable") : "unavailable";
    return {
      candles,
      source,
      status,
      delaySeconds: base?.delaySeconds ?? 0,
      ...(range !== "1D" && candles.length ? { note: SESSION_NOTE } : {}),
    };
  }
}

export const historyService = new HistoryService();
