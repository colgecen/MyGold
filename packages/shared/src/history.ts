import { MAX_CHART_POINTS, RANGE_SECONDS } from "./constants.js";
import type { Candle, Range } from "./types.js";

export interface TimedValue {
  time: number;
  value: number;
}

export function getRangeStartSeconds(
  range: Range,
  nowSeconds = Math.floor(Date.now() / 1000),
): number {
  if (range === "ALL") return 0;
  if (range === "YTD") {
    const date = new Date(nowSeconds * 1000);
    return Math.floor(Date.UTC(date.getUTCFullYear(), 0, 1) / 1000);
  }
  return nowSeconds - RANGE_SECONDS[range];
}

export function candleAtOrBefore(candles: Candle[], time: number): Candle | null {
  let low = 0;
  let high = candles.length - 1;
  let found: Candle | null = null;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const candle = candles[mid];
    if (!candle) break;
    if (candle.time <= time) {
      found = candle;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return found;
}

export function convertCandlesToTry(candles: Candle[], fxCandles: Candle[], divisor = 1): Candle[] {
  if (!fxCandles.length || divisor <= 0) return [];
  const out: Candle[] = [];
  for (const candle of candles) {
    const fx = candleAtOrBefore(fxCandles, candle.time);
    if (!fx) continue;
    const factor = fx.close / divisor;
    out.push({
      time: candle.time,
      open: candle.open * factor,
      high: candle.high * factor,
      low: candle.low * factor,
      close: candle.close * factor,
    });
  }
  return out;
}

export function downsampleCandles(candles: Candle[], maxPoints = MAX_CHART_POINTS): Candle[] {
  if (candles.length <= maxPoints) return candles;
  const bucketSize = Math.ceil(candles.length / maxPoints);
  const out: Candle[] = [];
  for (let i = 0; i < candles.length; i += bucketSize) {
    const bucket = candles.slice(i, i + bucketSize);
    const first = bucket[0];
    const last = bucket[bucket.length - 1];
    if (!first || !last) continue;
    let high = first.high;
    let low = first.low;
    for (const candle of bucket) {
      if (candle.high > high) high = candle.high;
      if (candle.low < low) low = candle.low;
    }
    out.push({ time: first.time, open: first.open, high, low, close: last.close });
  }
  return out;
}

export function normalizeSeries(series: TimedValue[]): TimedValue[] {
  if (!series.length) return [];
  const first = series[0];
  if (!first || first.value === 0) return [];
  const base = first.value;
  return series.map((point) => ({ time: point.time, value: (point.value / base) * 100 }));
}

export function alignTimedSeries(
  a: TimedValue[],
  b: TimedValue[],
): Array<[TimedValue, TimedValue]> {
  const map = new Map<number, TimedValue>();
  for (const point of b) map.set(point.time, point);
  const pairs: Array<[TimedValue, TimedValue]> = [];
  for (const point of a) {
    const match = map.get(point.time);
    if (match) pairs.push([point, match]);
  }
  return pairs;
}

export function calculateRatioSeries(a: TimedValue[], b: TimedValue[]): TimedValue[] {
  return alignTimedSeries(a, b)
    .filter(([, denominator]) => denominator.value !== 0)
    .map(([numerator, denominator]) => ({
      time: numerator.time,
      value: numerator.value / denominator.value,
    }));
}

export function computeReturns(values: number[]): number[] {
  const returns: number[] = [];
  for (let i = 1; i < values.length; i += 1) {
    const prev = values[i - 1];
    const current = values[i];
    if (prev == null || current == null || prev === 0) continue;
    returns.push((current - prev) / prev);
  }
  return returns;
}

export function correlation(a: number[], b: number[]): number | null {
  const length = Math.min(a.length, b.length);
  if (length < 3) return null;
  const x = a.slice(0, length);
  const y = b.slice(0, length);
  const meanX = x.reduce((sum, value) => sum + value, 0) / length;
  const meanY = y.reduce((sum, value) => sum + value, 0) / length;
  let numerator = 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < length; i += 1) {
    const dx = (x[i] ?? 0) - meanX;
    const dy = (y[i] ?? 0) - meanY;
    numerator += dx * dy;
    sumX += dx * dx;
    sumY += dy * dy;
  }
  const denominator = Math.sqrt(sumX * sumY);
  if (denominator === 0) return null;
  return numerator / denominator;
}

export function correlationFromSeries(a: TimedValue[], b: TimedValue[]): number | null {
  const pairs = alignTimedSeries(a, b);
  if (pairs.length < 4) return null;
  return correlation(
    computeReturns(pairs.map(([point]) => point.value)),
    computeReturns(pairs.map(([, point]) => point.value)),
  );
}

export function computeChangeOverDays(candles: Candle[], days: number): number | null {
  if (candles.length < 2) return null;
  const last = candles[candles.length - 1];
  if (!last) return null;
  const targetTime = last.time - days * 86400;
  const reference = candleAtOrBefore(candles, targetTime) ?? candles[0];
  if (!reference || reference.close === 0) return null;
  return ((last.close - reference.close) / reference.close) * 100;
}

export interface CandleStats {
  dayHigh: number | null;
  dayLow: number | null;
  high52w: number | null;
  low52w: number | null;
}

export function computeCandleStats(candles: Candle[]): CandleStats {
  if (!candles.length) {
    return { dayHigh: null, dayLow: null, high52w: null, low52w: null };
  }
  const last = candles[candles.length - 1];
  if (!last) return { dayHigh: null, dayLow: null, high52w: null, low52w: null };
  const dayStart = last.time - 86400;
  const yearStart = last.time - 365 * 86400;
  let dayHigh = -Infinity;
  let dayLow = Infinity;
  let high52w = -Infinity;
  let low52w = Infinity;
  for (const candle of candles) {
    if (candle.time >= yearStart) {
      high52w = Math.max(high52w, candle.high);
      low52w = Math.min(low52w, candle.low);
    }
    if (candle.time >= dayStart) {
      dayHigh = Math.max(dayHigh, candle.high);
      dayLow = Math.min(dayLow, candle.low);
    }
  }
  return {
    dayHigh: Number.isFinite(dayHigh) ? dayHigh : null,
    dayLow: Number.isFinite(dayLow) ? dayLow : null,
    high52w: Number.isFinite(high52w) ? high52w : null,
    low52w: Number.isFinite(low52w) ? low52w : null,
  };
}

export function applyRealtimeTick(
  candles: Candle[],
  price: number,
  timestampMs: number,
  intervalSeconds: number,
): Candle[] {
  if (!Number.isFinite(price)) return candles;
  const time = Math.floor(timestampMs / 1000);
  if (!candles.length) {
    return [{ time, open: price, high: price, low: price, close: price }];
  }
  const last = candles[candles.length - 1];
  if (!last) return candles;
  const bucketTime = Math.floor(time / intervalSeconds) * intervalSeconds;
  if (bucketTime <= last.time) {
    const updated: Candle = {
      ...last,
      high: Math.max(last.high, price),
      low: Math.min(last.low, price),
      close: price,
    };
    return [...candles.slice(0, -1), updated];
  }
  return [
    ...candles,
    { time: bucketTime, open: last.close, high: price, low: price, close: price },
  ];
}
