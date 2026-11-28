import { describe, expect, it } from "vitest";
import { estimateDiamond, type DiamondReference } from "./diamond.js";
import type { DiamondInput } from "./types.js";

const reference: DiamondReference = {
  version: "test",
  currency: "USD",
  effectiveDate: "2026-01-01",
  caratBands: [{ min: 1, max: 2, baseUsdPerCarat: 5000 }],
  colorMultipliers: { D: 1.4, G: 1 } as DiamondReference["colorMultipliers"],
  clarityMultipliers: { VS1: 1, SI1: 0.8 } as DiamondReference["clarityMultipliers"],
  cutMultipliers: { Excellent: 1, Good: 0.9 } as DiamondReference["cutMultipliers"],
  certificateMultipliers: { GIA: 1, none: 0.8 } as DiamondReference["certificateMultipliers"],
  originMultipliers: { natural: 1, lab: 0.4 } as DiamondReference["originMultipliers"],
  rangePct: { low: -0.1, high: 0.1 },
  methodology: { tr: "test", en: "test" },
};

const input: DiamondInput = {
  carat: 1.5,
  color: "G",
  clarity: "VS1",
  cut: "Excellent",
  certificate: "GIA",
  origin: "natural",
};

describe("estimateDiamond", () => {
  it("applies multipliers and carat weight", () => {
    const estimate = estimateDiamond(input, reference, 40);
    expect(estimate.usdPerCarat.mid).toBe(5000);
    expect(estimate.totalUsd.mid).toBe(7500);
    expect(estimate.totalTry?.mid).toBe(300_000);
    expect(estimate.status).toBe("estimated");
  });

  it("returns a range around the mid price", () => {
    const estimate = estimateDiamond(input, reference, null);
    expect(estimate.usdPerCarat.low).toBeCloseTo(4500, 6);
    expect(estimate.usdPerCarat.high).toBeCloseTo(5500, 6);
    expect(estimate.totalTry).toBeNull();
  });

  it("reduces lab-grown prices", () => {
    const natural = estimateDiamond(input, reference, null);
    const lab = estimateDiamond({ ...input, origin: "lab" }, reference, null);
    expect(lab.usdPerCarat.mid).toBeCloseTo(natural.usdPerCarat.mid * 0.4, 6);
  });

  it("throws for carat outside every band", () => {
    expect(() => estimateDiamond({ ...input, carat: 5 }, reference, null)).toThrow();
  });

  it("throws for non-positive carat", () => {
    expect(() => estimateDiamond({ ...input, carat: 0 }, reference, null)).toThrow();
  });
});
