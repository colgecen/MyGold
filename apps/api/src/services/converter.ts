import {
  calculateConverter,
  type ConverterResult,
  type Currency,
  type Unit,
} from "@mygold/shared";
import type { Karat } from "@mygold/shared";
import { marketEngine } from "./market.js";

export const CONVERTER_UNITS: Unit[] = ["g", "oz", "kg", "tola"];

export function convertGold(input: {
  weight: number;
  unit: Unit;
  karat: Karat;
  currency: Currency;
}): ConverterResult | null {
  const quote = marketEngine.getQuote("GRAM_ALTIN");
  if (!quote) return null;
  const pricePerGram = input.currency === "TRY" ? quote.priceTry : quote.priceUsd;
  if (pricePerGram == null || !Number.isFinite(pricePerGram)) return null;
  return calculateConverter({
    weight: input.weight,
    unit: input.unit,
    karat: input.karat,
    pricePerGram,
    currency: input.currency,
  });
}
