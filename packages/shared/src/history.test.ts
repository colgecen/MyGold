import { describe, expect, it } from "vitest";
import {
  applyRealtimeTick,
  convertCandlesToTry,
  correlationFromSeries,
  downsampleCandles,
  normalizeSeries,
} from "./history.js";
import type { Candle } from "./types.js";

function candle(time: number, close: number): Candle {
  return { time, open: close, high: close, low: close, close };
}

describe("convertCandlesToTry", () => {
  it("uses the historical FX rate at or before each candle", () => {
    const base = [candle(100, 10), candle(200, 20)];
    const fx = [candle(90, 30), candle(150, 40)];
    const converted = convertCandlesToTry(base, fx);
    expect(converted).toHaveLength(2);
    expect(converted[0]?.close).toBe(300);
    expect(converted[1]?.close).toBe(800);
  });

  it("drops candles that have no earlier FX rate", () => {
    const converted = convertCandlesToTry([candle(10, 5)], [candle(20, 30)]);
    expect(converted).toHaveLength(0);
  });
});

describe("downsampleCandles", () => {
  it("keeps the outer high and low of each bucket", () => {
    const candles: Candle[] = [
      { time: 1, open: 1, high: 5, low: 1, close: 2 },
      { time: 2, open: 2, high: 9, low: 2, close: 4 },
      { time: 3, open: 4, high: 4, low: 0.5, close: 1 },
      { time: 4, open: 1, high: 3, low: 1, close: 3 },
    ];
    const out = downsampleCandles(candles, 2);
    expect(out).toHaveLength(2);
    expect(out[0]?.high).toBe(9);
    expect(out[0]?.low).toBe(1);
    expect(out[1]?.high).toBe(4);
    expect(out[1]?.low).toBe(0.5);
  });
});

describe("applyRealtimeTick", () => {
  it("updates the last candle inside the same bucket", () => {
    const candles = [candle(300, 10)];
    const out = applyRealtimeTick(candles, 12, 310_000, 300);
    expect(out).toHaveLength(1);
    expect(out[0]?.close).toBe(12);
    expect(out[0]?.high).toBe(12);
  });

  it("appends a new candle in the next bucket", () => {
    const candles = [candle(300, 10)];
    const out = applyRealtimeTick(candles, 11, 700_000, 300);
    expect(out).toHaveLength(2);
    expect(out[1]?.open).toBe(10);
    expect(out[1]?.close).toBe(11);
  });
});

describe("correlationFromSeries", () => {
  it("detects a perfect positive relationship", () => {
    const a = [1, 2, 3, 4, 5].map((value, index) => ({ time: index, value }));
    const b = [2, 4, 6, 8, 10].map((value, index) => ({ time: index, value }));
    expect(correlationFromSeries(a, b)).toBeCloseTo(1, 6);
  });

  it("returns null for short series", () => {
    expect(correlationFromSeries([{ time: 1, value: 1 }], [])).toBeNull();
  });
});

describe("normalizeSeries", () => {
  it("rebases the first point to 100", () => {
    const out = normalizeSeries([
      { time: 1, value: 10 },
      { time: 2, value: 15 },
    ]);
    expect(out[1]?.value).toBeCloseTo(150, 6);
  });
});
