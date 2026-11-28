import type { Candle } from "./types.js";
import type { TimedValue } from "./history.js";

export function sma(candles: Candle[], period: number): TimedValue[] {
  if (period <= 0 || candles.length < period) return [];
  const out: TimedValue[] = [];
  let sum = 0;
  for (let i = 0; i < candles.length; i += 1) {
    sum += candles[i]?.close ?? 0;
    if (i >= period) sum -= candles[i - period]?.close ?? 0;
    if (i >= period - 1) {
      const candle = candles[i];
      if (candle) out.push({ time: candle.time, value: sum / period });
    }
  }
  return out;
}

function emaValues(values: number[], period: number): Array<number | null> {
  const out: Array<number | null> = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const multiplier = 2 / (period + 1);
  let seed = 0;
  for (let i = 0; i < period; i += 1) seed += values[i] ?? 0;
  let previous = seed / period;
  out[period - 1] = previous;
  for (let i = period; i < values.length; i += 1) {
    const value = values[i] ?? 0;
    previous = (value - previous) * multiplier + previous;
    out[i] = previous;
  }
  return out;
}

export function ema(candles: Candle[], period: number): TimedValue[] {
  const values = candles.map((candle) => candle.close);
  const computed = emaValues(values, period);
  const out: TimedValue[] = [];
  for (let i = 0; i < candles.length; i += 1) {
    const value = computed[i];
    const candle = candles[i];
    if (value != null && candle) out.push({ time: candle.time, value });
  }
  return out;
}

export interface BollingerBands {
  middle: TimedValue[];
  upper: TimedValue[];
  lower: TimedValue[];
}

export function bollinger(candles: Candle[], period = 20, multiplier = 2): BollingerBands {
  const middle = sma(candles, period);
  if (!middle.length) return { middle: [], upper: [], lower: [] };
  const upper: TimedValue[] = [];
  const lower: TimedValue[] = [];
  for (let i = period - 1; i < candles.length; i += 1) {
    const candle = candles[i];
    const mean = middle[i - (period - 1)];
    if (!candle || !mean) continue;
    let variance = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      const close = candles[j]?.close ?? mean.value;
      variance += (close - mean.value) ** 2;
    }
    const deviation = Math.sqrt(variance / period);
    upper.push({ time: candle.time, value: mean.value + multiplier * deviation });
    lower.push({ time: candle.time, value: mean.value - multiplier * deviation });
  }
  return { middle, upper, lower };
}

export function rsi(candles: Candle[], period = 14): TimedValue[] {
  if (candles.length <= period) return [];
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i += 1) {
    const current = candles[i]?.close ?? 0;
    const previous = candles[i - 1]?.close ?? 0;
    const change = current - previous;
    if (change >= 0) gain += change;
    else loss -= change;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  const out: TimedValue[] = [];
  const first = candles[period];
  if (first) {
    out.push({
      time: first.time,
      value: avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss),
    });
  }
  for (let i = period + 1; i < candles.length; i += 1) {
    const current = candles[i];
    const previous = candles[i - 1];
    if (!current || !previous) continue;
    const change = current.close - previous.close;
    const currentGain = change >= 0 ? change : 0;
    const currentLoss = change < 0 ? -change : 0;
    avgGain = (avgGain * (period - 1) + currentGain) / period;
    avgLoss = (avgLoss * (period - 1) + currentLoss) / period;
    out.push({
      time: current.time,
      value: avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss),
    });
  }
  return out;
}

export interface MacdResult {
  macd: TimedValue[];
  signal: TimedValue[];
  histogram: TimedValue[];
}

export function macd(
  candles: Candle[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9,
): MacdResult {
  if (candles.length < slowPeriod) return { macd: [], signal: [], histogram: [] };
  const closes = candles.map((candle) => candle.close);
  const fast = emaValues(closes, fastPeriod);
  const slow = emaValues(closes, slowPeriod);
  const macdValues: Array<number | null> = closes.map((_, index) => {
    const f = fast[index];
    const s = slow[index];
    return f != null && s != null ? f - s : null;
  });
  const firstIndex = macdValues.findIndex((value) => value != null);
  const compact: number[] = [];
  for (let i = firstIndex; i < macdValues.length; i += 1) {
    const value = macdValues[i];
    if (value != null) compact.push(value);
  }
  const signalCompact = emaValues(compact, signalPeriod);
  const signalValues: Array<number | null> = new Array(closes.length).fill(null);
  for (let i = 0; i < signalCompact.length; i += 1) {
    signalValues[firstIndex + i] = signalCompact[i] ?? null;
  }
  const macdOut: TimedValue[] = [];
  const signalOut: TimedValue[] = [];
  const histogramOut: TimedValue[] = [];
  for (let i = 0; i < candles.length; i += 1) {
    const candle = candles[i];
    const value = macdValues[i];
    if (!candle || value == null) continue;
    macdOut.push({ time: candle.time, value });
    const signal = signalValues[i];
    if (signal != null) {
      signalOut.push({ time: candle.time, value: signal });
      histogramOut.push({ time: candle.time, value: value - signal });
    }
  }
  return { macd: macdOut, signal: signalOut, histogram: histogramOut };
}
