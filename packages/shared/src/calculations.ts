import { getAsset } from "./assets.js";
import {
  DELAY_AFTER_MS,
  KARAT_FACTORS,
  STALE_AFTER_MS,
  TROY_OUNCE_GRAMS,
  UNIT_TO_GRAMS,
  type Karat,
} from "./constants.js";
import type {
  AssetDefinition,
  AssetId,
  AssetQuote,
  BaseQuote,
  ConnectionStatus,
  ConverterResult,
  Currency,
  DataStatus,
  Unit,
} from "./types.js";

export function safeDivide(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return null;
  }
  return numerator / denominator;
}

export function computeChangePct(current: number | null, previous: number | null): number | null {
  if (current == null || previous == null || previous === 0) return null;
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null;
  return ((current - previous) / previous) * 100;
}

export function computeChangeAbs(current: number | null, previous: number | null): number | null {
  if (current == null || previous == null) return null;
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null;
  return current - previous;
}

export function calculateGramPrice(usdPerOunce: number, usdTry: number): number {
  return (usdPerOunce * usdTry) / TROY_OUNCE_GRAMS;
}

export function calculateKaratPrice(price24: number, karat: Karat): number {
  return price24 * KARAT_FACTORS[karat];
}

export function convertWeight(value: number, from: Unit, to: Unit): number | null {
  if (
    from === "t" ||
    from === "ct" ||
    from === "USD" ||
    to === "t" ||
    to === "ct" ||
    to === "USD"
  ) {
    return null;
  }
  const grams = value * UNIT_TO_GRAMS[from];
  return grams / UNIT_TO_GRAMS[to];
}

export function calculateConverter(input: {
  weight: number;
  unit: Unit;
  karat: Karat;
  pricePerGram: number;
  currency: Currency;
}): ConverterResult {
  const { weight, unit, karat, pricePerGram, currency } = input;
  const unitGrams = unit === "t" || unit === "ct" || unit === "USD" ? 0 : UNIT_TO_GRAMS[unit];
  const pureGrams = weight * unitGrams * KARAT_FACTORS[karat];
  return {
    weight,
    unit,
    karat,
    pureGrams,
    pricePerGram,
    total: pureGrams * pricePerGram,
    currency,
  };
}

export function combineStatus(a: DataStatus, b: DataStatus): DataStatus {
  const rank: Record<DataStatus, number> = {
    unavailable: 6,
    stale: 5,
    demo: 4,
    estimated: 3,
    delayed: 2,
    live: 1,
  };
  return rank[a] >= rank[b] ? a : b;
}

export function resolveDataStatus(input: {
  baseStatus: DataStatus;
  ageMs: number;
  delaySeconds: number;
  estimated?: boolean;
}): DataStatus {
  const { baseStatus, ageMs, delaySeconds, estimated } = input;
  if (baseStatus === "unavailable") return "unavailable";
  if (baseStatus === "demo") return "demo";
  if (estimated) return "estimated";
  if (ageMs > STALE_AFTER_MS) return "stale";
  if (baseStatus === "delayed" || ageMs > DELAY_AFTER_MS || delaySeconds >= 30) {
    return "delayed";
  }
  return "live";
}

function pickStatus(...statuses: Array<DataStatus | undefined>): DataStatus {
  return statuses.reduce<DataStatus>(
    (acc, status) => (status ? combineStatus(acc, status) : acc),
    "live",
  );
}

export interface DeriveAssetQuoteInput {
  assetId: AssetId;
  base?: BaseQuote;
  fx?: BaseQuote;
  sparkline?: number[];
  now?: number;
}

export function deriveAssetQuote(input: DeriveAssetQuoteInput): AssetQuote {
  const asset = getAsset(input.assetId);
  const now = input.now ?? Date.now();
  const base = input.base;
  const fx = input.fx;

  if (!base) {
    return unavailableQuote(asset, now);
  }

  const usesFx = asset.id !== "USD_TRY" && fx != null;
  const statusBase = pickStatus(base.status, usesFx ? fx?.status : undefined);
  const lastUpdated = Math.min(
    base.timestamp,
    usesFx ? (fx?.timestamp ?? base.timestamp) : base.timestamp,
  );
  const ageMs = Math.max(0, now - lastUpdated);
  const delaySeconds = Math.max(base.delaySeconds, usesFx ? (fx?.delaySeconds ?? 0) : 0);
  const status = resolveDataStatus({ baseStatus: statusBase, ageMs, delaySeconds });

  if (asset.id === "USD_TRY") {
    const priceTry = base.price;
    const previousCloseTry = base.previousClose;
    const changePctTry = base.changePct ?? computeChangePct(priceTry, previousCloseTry);
    return {
      assetId: asset.id,
      unit: asset.unit,
      priceTry,
      priceUsd: 1,
      changePctTry,
      changePctUsd: 0,
      changeAbsTry: computeChangeAbs(priceTry, previousCloseTry),
      changeAbsUsd: 0,
      previousCloseTry,
      previousCloseUsd: 1,
      status,
      source: base.source,
      lastUpdated,
      delaySeconds,
      sparkline: input.sparkline?.length ? input.sparkline : [priceTry],
      stale: ageMs > STALE_AFTER_MS,
      ageMs,
    };
  }

  if (asset.derivedFromFx) {
    const priceUsd = base.price / TROY_OUNCE_GRAMS;
    const previousCloseUsd =
      base.previousClose == null ? null : base.previousClose / TROY_OUNCE_GRAMS;
    const priceTry = fx ? (base.price * fx.price) / TROY_OUNCE_GRAMS : null;
    const previousCloseTry =
      fx && base.previousClose != null
        ? (base.previousClose * (fx.previousClose ?? fx.price)) / TROY_OUNCE_GRAMS
        : null;
    return {
      assetId: asset.id,
      unit: asset.unit,
      priceTry,
      priceUsd,
      changePctTry: computeChangePct(priceTry, previousCloseTry),
      changePctUsd: base.changePct ?? computeChangePct(priceUsd, previousCloseUsd),
      changeAbsTry: computeChangeAbs(priceTry, previousCloseTry),
      changeAbsUsd: computeChangeAbs(priceUsd, previousCloseUsd),
      previousCloseTry,
      previousCloseUsd,
      status,
      source: base.source,
      lastUpdated,
      delaySeconds,
      sparkline: input.sparkline?.length
        ? input.sparkline
        : [priceTry ?? priceUsd].filter((v): v is number => v != null),
      stale: ageMs > STALE_AFTER_MS,
      ageMs,
    };
  }

  const priceUsd = base.price;
  const previousCloseUsd = base.previousClose;
  const priceTry = fx ? base.price * fx.price : null;
  const previousCloseTry =
    fx && base.previousClose != null ? base.previousClose * (fx.previousClose ?? fx.price) : null;
  const changePctUsd = base.changePct ?? computeChangePct(priceUsd, previousCloseUsd);
  const changePctTry = computeChangePct(priceTry, previousCloseTry);

  return {
    assetId: asset.id,
    unit: asset.unit,
    priceTry,
    priceUsd,
    changePctTry,
    changePctUsd,
    changeAbsTry: computeChangeAbs(priceTry, previousCloseTry),
    changeAbsUsd: computeChangeAbs(priceUsd, previousCloseUsd),
    previousCloseTry,
    previousCloseUsd,
    status,
    source: base.source,
    lastUpdated,
    delaySeconds,
    sparkline: input.sparkline?.length
      ? input.sparkline
      : [priceTry ?? priceUsd].filter((v): v is number => v != null),
    stale: ageMs > STALE_AFTER_MS,
    ageMs,
  };
}

export function unavailableQuote(asset: AssetDefinition, now = Date.now()): AssetQuote {
  return {
    assetId: asset.id,
    unit: asset.unit,
    priceTry: null,
    priceUsd: null,
    changePctTry: null,
    changePctUsd: null,
    changeAbsTry: null,
    changeAbsUsd: null,
    previousCloseTry: null,
    previousCloseUsd: null,
    status: "unavailable",
    source: asset.primaryProvider,
    lastUpdated: 0,
    delaySeconds: 0,
    sparkline: [],
    stale: true,
    ageMs: now,
  };
}

export function getQuotePrice(quote: AssetQuote, currency: Currency): number | null {
  return currency === "TRY" ? quote.priceTry : quote.priceUsd;
}

export function getQuoteChangePct(quote: AssetQuote, currency: Currency): number | null {
  return currency === "TRY" ? quote.changePctTry : quote.changePctUsd;
}

export function getQuoteChangeAbs(quote: AssetQuote, currency: Currency): number | null {
  return currency === "TRY" ? quote.changeAbsTry : quote.changeAbsUsd;
}

export function computeConnectionStatus(quotes: AssetQuote[]): ConnectionStatus {
  if (!quotes.length) return "no_connection";
  const available = quotes.filter((quote) => quote.status !== "unavailable");
  if (!available.length) return "no_connection";
  const allFresh = available.every((quote) => quote.status === "live" || quote.status === "demo");
  return allFresh ? "live" : "degraded";
}
