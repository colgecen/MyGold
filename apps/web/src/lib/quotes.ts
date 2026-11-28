import {
  getQuoteChangePct,
  getQuotePrice,
  type AssetDefinition,
  type AssetQuote,
  type Currency,
} from "@mygold/shared";

export function priceOf(quote: AssetQuote | undefined, currency: Currency): number | null {
  if (!quote) return null;
  return getQuotePrice(quote, currency);
}

export function changeOf(quote: AssetQuote | undefined, currency: Currency): number | null {
  if (!quote) return null;
  return getQuoteChangePct(quote, currency);
}

export function absChangeOf(quote: AssetQuote | undefined, currency: Currency): number | null {
  if (!quote) return null;
  return currency === "TRY" ? quote.changeAbsTry : quote.changeAbsUsd;
}

export function decimalsOf(asset: AssetDefinition): number {
  return asset.id === "USD_TRY" ? 4 : asset.decimals;
}
