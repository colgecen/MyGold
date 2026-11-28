import { describe, expect, it } from "vitest";
import {
  calculateConverter,
  calculateGramPrice,
  calculateKaratPrice,
  combineStatus,
  computeChangePct,
  convertWeight,
  deriveAssetQuote,
  resolveDataStatus,
} from "./calculations.js";
import { TROY_OUNCE_GRAMS } from "./constants.js";
import type { BaseQuote } from "./types.js";

function baseQuote(overrides: Partial<BaseQuote> = {}): BaseQuote {
  return {
    symbol: "XAU_USD",
    price: 2000,
    currency: "USD",
    unit: "oz",
    changePct: 1,
    changeAbs: 20,
    previousClose: 1980,
    timestamp: 1_700_000_000_000,
    source: "twelvedata",
    delaySeconds: 0,
    status: "live",
    ...overrides,
  };
}

describe("calculateGramPrice", () => {
  it("converts ounce USD and USD/TRY into gram TRY", () => {
    const result = calculateGramPrice(2000, 32);
    expect(result).toBeCloseTo((2000 * 32) / TROY_OUNCE_GRAMS, 6);
  });

  it("never returns NaN for invalid input", () => {
    expect(Number.isFinite(calculateGramPrice(1, 1))).toBe(true);
  });
});

describe("calculateKaratPrice", () => {
  it("applies karat purity factors", () => {
    expect(calculateKaratPrice(1000, 24)).toBe(1000);
    expect(calculateKaratPrice(1000, 22)).toBeCloseTo(916, 6);
    expect(calculateKaratPrice(1000, 18)).toBeCloseTo(750, 6);
    expect(calculateKaratPrice(1000, 14)).toBeCloseTo(585, 6);
  });
});

describe("convertWeight", () => {
  it("converts grams to troy ounces", () => {
    expect(convertWeight(TROY_OUNCE_GRAMS, "g", "oz")).toBeCloseTo(1, 9);
  });

  it("rejects non-weight units", () => {
    expect(convertWeight(1, "t", "g")).toBeNull();
  });
});

describe("calculateConverter", () => {
  it("multiplies pure grams by the gram price", () => {
    const result = calculateConverter({
      weight: 10,
      unit: "g",
      karat: 22,
      pricePerGram: 100,
      currency: "TRY",
    });
    expect(result.pureGrams).toBeCloseTo(9.16, 6);
    expect(result.total).toBeCloseTo(916, 6);
  });
});

describe("change helpers", () => {
  it("computes percent change and guards zero", () => {
    expect(computeChangePct(110, 100)).toBeCloseTo(10, 6);
    expect(computeChangePct(10, 0)).toBeNull();
    expect(computeChangePct(null, 10)).toBeNull();
  });
});

describe("resolveDataStatus", () => {
  it("marks fresh data live", () => {
    expect(
      resolveDataStatus({ baseStatus: "live", ageMs: 1000, delaySeconds: 0 }),
    ).toBe("live");
  });

  it("marks 31 second old data delayed", () => {
    expect(
      resolveDataStatus({ baseStatus: "live", ageMs: 31_000, delaySeconds: 0 }),
    ).toBe("delayed");
  });

  it("marks data older than two minutes stale", () => {
    expect(
      resolveDataStatus({ baseStatus: "live", ageMs: 121_000, delaySeconds: 0 }),
    ).toBe("stale");
  });

  it("preserves demo and unavailable statuses", () => {
    expect(
      resolveDataStatus({ baseStatus: "demo", ageMs: 0, delaySeconds: 0 }),
    ).toBe("demo");
    expect(
      resolveDataStatus({ baseStatus: "unavailable", ageMs: 0, delaySeconds: 0 }),
    ).toBe("unavailable");
  });

  it("keeps delayed when the provider declares a delay", () => {
    expect(
      resolveDataStatus({ baseStatus: "delayed", ageMs: 0, delaySeconds: 60 }),
    ).toBe("delayed");
  });
});

describe("combineStatus", () => {
  it("picks the more severe status", () => {
    expect(combineStatus("live", "delayed")).toBe("delayed");
    expect(combineStatus("demo", "live")).toBe("demo");
    expect(combineStatus("stale", "delayed")).toBe("stale");
    expect(combineStatus("stale", "unavailable")).toBe("unavailable");
  });
});

describe("deriveAssetQuote", () => {
  it("derives gram gold in TRY from ounce gold and USD/TRY", () => {
    const quote = deriveAssetQuote({
      assetId: "GRAM_ALTIN",
      base: baseQuote(),
      fx: baseQuote({ symbol: "USD_TRY", price: 32, unit: "USD", currency: "TRY" }),
      now: 1_700_000_000_000,
    });
    expect(quote.priceTry).toBeCloseTo((2000 * 32) / TROY_OUNCE_GRAMS, 6);
    expect(quote.priceUsd).toBeCloseTo(2000 / TROY_OUNCE_GRAMS, 6);
  });

  it("reports unavailable when the base quote is missing", () => {
    const quote = deriveAssetQuote({ assetId: "GUMUS", now: Date.now() });
    expect(quote.status).toBe("unavailable");
    expect(quote.priceTry).toBeNull();
  });

  it("marks a quote stale when the timestamp is old", () => {
    const now = 1_700_010_000_000;
    const quote = deriveAssetQuote({
      assetId: "ONS_ALTIN",
      base: baseQuote({ timestamp: now - 180_000 }),
      now,
    });
    expect(quote.stale).toBe(true);
    expect(quote.status).toBe("stale");
  });

  it("marks demo quotes as demo regardless of age", () => {
    const now = 1_700_010_000_000;
    const quote = deriveAssetQuote({
      assetId: "ONS_ALTIN",
      base: baseQuote({ source: "mock", status: "demo", timestamp: now }),
      now,
    });
    expect(quote.status).toBe("demo");
  });
});
