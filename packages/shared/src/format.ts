import type { AssetDefinition, Currency, Locale, Unit } from "./types.js";

export function localeTag(locale: Locale): string {
  return locale === "tr" ? "tr-TR" : "en-US";
}

export function formatNumber(
  value: number | null | undefined,
  locale: Locale,
  decimals = 2,
): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat(localeTag(locale), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCurrency(
  value: number | null | undefined,
  currency: Currency,
  locale: Locale,
  decimals = 2,
): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat(localeTag(locale), {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPercent(
  value: number | null | undefined,
  locale: Locale,
  decimals = 2,
): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat(localeTag(locale), {
    style: "percent",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    signDisplay: "exceptZero",
  }).format(value / 100);
}

export function formatSignedNumber(
  value: number | null | undefined,
  locale: Locale,
  decimals = 2,
): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat(localeTag(locale), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    signDisplay: "exceptZero",
  }).format(value);
}

export function formatDateTime(
  timestamp: number | null | undefined,
  locale: Locale,
  timeZone = "Europe/Istanbul",
): string {
  if (timestamp == null || !Number.isFinite(timestamp)) return "—";
  return new Intl.DateTimeFormat(localeTag(locale), {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone,
  }).format(new Date(timestamp));
}

export function formatClock(
  date: Date,
  locale: Locale,
  timeZone = "Europe/Istanbul",
): string {
  return new Intl.DateTimeFormat(localeTag(locale), {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone,
  }).format(date);
}

export function formatAge(ms: number, locale: Locale): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  if (seconds < 60) return locale === "tr" ? `${seconds} sn` : `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return locale === "tr" ? `${minutes} dk` : `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  return locale === "tr" ? `${hours} sa` : `${hours}h`;
}

export function formatUnit(unit: Unit, locale: Locale): string {
  const tr: Record<Unit, string> = {
    g: "g",
    oz: "ons",
    kg: "kg",
    t: "ton",
    ct: "karat",
    tola: "tola",
    USD: "USD",
  };
  const en: Record<Unit, string> = {
    g: "g",
    oz: "oz",
    kg: "kg",
    t: "t",
    ct: "ct",
    tola: "tola",
    USD: "USD",
  };
  return locale === "tr" ? tr[unit] : en[unit];
}

export function formatAssetPrice(
  value: number | null | undefined,
  asset: AssetDefinition,
  locale: Locale,
  currency: Currency,
): string {
  const decimals = asset.id === "USD_TRY" ? 4 : asset.decimals;
  return formatCurrency(value, currency, locale, decimals);
}

export function formatPriceWithUnit(
  value: number | null | undefined,
  asset: AssetDefinition,
  locale: Locale,
  currency: Currency,
): string {
  return `${formatAssetPrice(value, asset, locale, currency)} / ${formatUnit(asset.unit, locale)}`;
}

export function formatDiamondCarat(value: number | null | undefined, locale: Locale): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `${formatNumber(value, locale, 2)} ct`;
}
