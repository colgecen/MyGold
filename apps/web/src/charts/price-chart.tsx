import { useEffect, useRef } from "react";
import {
  ColorType,
  CrosshairMode,
  createChart,
  type IChartApi,
  type UTCTimestamp,
} from "lightweight-charts";
import {
  bollinger,
  formatNumber,
  rsi as computeRsi,
  sma,
  type Candle,
  type ChartType,
  type Locale,
} from "@mygold/shared";
import { cn } from "@/lib/utils";

export interface PriceChartProps {
  candles: Candle[];
  chartType: ChartType;
  locale: Locale;
  decimals: number;
  height?: number;
  showSma20: boolean;
  showSma50: boolean;
  showBollinger: boolean;
  showRsi: boolean;
  theme: string;
  className?: string;
}

interface Palette {
  fg: string;
  muted: string;
  line: string;
  accent: string;
  gold: string;
  info: string;
  positive: string;
  negative: string;
  accentFill: string;
}

function cssTriplet(name: string): string {
  return getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim()
    .replace(/\s+/g, " ");
}

function rgb(name: string, alpha = 1): string {
  const [r = 0, g = 0, b = 0] = cssTriplet(name).split(" ").map(Number);
  return alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function readPalette(): Palette {
  return {
    fg: rgb("--fg"),
    muted: rgb("--muted"),
    line: rgb("--line", 0.55),
    accent: rgb("--accent"),
    gold: rgb("--gold"),
    info: rgb("--info"),
    positive: rgb("--positive"),
    negative: rgb("--negative"),
    accentFill: rgb("--accent", 0.22),
  };
}

export function PriceChart({
  candles,
  chartType,
  locale,
  decimals,
  height = 380,
  showSma20,
  showSma50,
  showBollinger,
  showRsi,
  theme,
  className,
}: PriceChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rsiRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || candles.length === 0) return;

    const palette = readPalette();
    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: palette.muted,
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: 11,
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: palette.line },
        horzLines: { color: palette.line },
      },
      rightPriceScale: {
        borderColor: palette.line,
        scaleMargins: { top: 0.12, bottom: 0.12 },
      },
      timeScale: {
        borderColor: palette.line,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 6,
        barSpacing: 6,
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          color: palette.accent,
          width: 1,
          style: 3,
          labelBackgroundColor: palette.accent,
        },
        horzLine: {
          color: palette.accent,
          width: 1,
          style: 3,
          labelBackgroundColor: palette.accent,
        },
      },
      localization: {
        locale: locale === "tr" ? "tr-TR" : "en-US",
        priceFormatter: (price: number) => formatNumber(price, locale, decimals),
      },
      handleScroll: { vertTouchDrag: false },
    });

    const lineTime = (time: number) => time as UTCTimestamp;

    if (chartType === "candles") {
      const series = chart.addCandlestickSeries({
        upColor: palette.positive,
        downColor: palette.negative,
        wickUpColor: palette.positive,
        wickDownColor: palette.negative,
        borderVisible: false,
        priceLineVisible: false,
      });
      series.setData(
        candles.map((candle) => ({
          time: lineTime(candle.time),
          open: candle.open,
          high: candle.high,
          low: candle.low,
          close: candle.close,
        })),
      );
    } else if (chartType === "ohlc") {
      const series = chart.addBarSeries({
        upColor: palette.positive,
        downColor: palette.negative,
        thinBars: true,
        priceLineVisible: false,
      });
      series.setData(
        candles.map((candle) => ({
          time: lineTime(candle.time),
          open: candle.open,
          high: candle.high,
          low: candle.low,
          close: candle.close,
        })),
      );
    } else if (chartType === "line") {
      const series = chart.addLineSeries({
        color: palette.accent,
        lineWidth: 2,
        priceLineVisible: false,
      });
      series.setData(
        candles.map((candle) => ({ time: lineTime(candle.time), value: candle.close })),
      );
    } else {
      const series = chart.addAreaSeries({
        lineColor: palette.accent,
        topColor: palette.accentFill,
        bottomColor: "rgba(0,0,0,0)",
        lineWidth: 2,
        priceLineVisible: false,
      });
      series.setData(
        candles.map((candle) => ({ time: lineTime(candle.time), value: candle.close })),
      );
    }

    if (showSma20) {
      const series = chart.addLineSeries({
        color: palette.gold,
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      series.setData(
        sma(candles, 20).map((point) => ({
          time: lineTime(point.time),
          value: point.value,
        })),
      );
    }

    if (showSma50) {
      const series = chart.addLineSeries({
        color: palette.info,
        lineWidth: 1,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      series.setData(
        sma(candles, 50).map((point) => ({
          time: lineTime(point.time),
          value: point.value,
        })),
      );
    }

    if (showBollinger) {
      const bands = bollinger(candles, 20, 2);
      const upper = chart.addLineSeries({
        color: palette.muted,
        lineWidth: 1,
        lineStyle: 2,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      const lower = chart.addLineSeries({
        color: palette.muted,
        lineWidth: 1,
        lineStyle: 2,
        priceLineVisible: false,
        lastValueVisible: false,
      });
      upper.setData(
        bands.upper.map((point) => ({ time: lineTime(point.time), value: point.value })),
      );
      lower.setData(
        bands.lower.map((point) => ({ time: lineTime(point.time), value: point.value })),
      );
    }

    // Pad both edges so the first and last time labels are not clipped by the
    // plot border.
    const visibleRange = { from: -1.5, to: candles.length + 2.5 };
    chart.timeScale().setVisibleLogicalRange(visibleRange);

    let rsiChart: IChartApi | null = null;
    if (showRsi && rsiRef.current && candles.length > 15) {
      rsiChart = createChart(rsiRef.current, {
        autoSize: true,
        layout: {
          background: { type: ColorType.Solid, color: "transparent" },
          textColor: palette.muted,
          fontFamily: "Inter, system-ui, sans-serif",
          fontSize: 10,
        },
        grid: {
          vertLines: { visible: false },
          horzLines: { color: palette.line },
        },
        rightPriceScale: {
          borderColor: palette.line,
          scaleMargins: { top: 0.1, bottom: 0.1 },
        },
        timeScale: { visible: false, borderColor: palette.line },
        crosshair: { mode: CrosshairMode.Normal },
        handleScroll: false,
        handleScale: false,
      });
      const rsiSeries = rsiChart.addLineSeries({
        color: palette.info,
        lineWidth: 1,
        priceLineVisible: false,
      });
      rsiSeries.setData(
        computeRsi(candles, 14).map((point) => ({
          time: lineTime(point.time),
          value: point.value,
        })),
      );
      rsiSeries.createPriceLine({
        price: 70,
        color: palette.negative,
        lineWidth: 1,
        lineStyle: 2,
        axisLabelVisible: true,
        title: "70",
      });
      rsiSeries.createPriceLine({
        price: 30,
        color: palette.positive,
        lineWidth: 1,
        lineStyle: 2,
        axisLabelVisible: true,
        title: "30",
      });
      rsiChart.timeScale().setVisibleLogicalRange(visibleRange);

      const mainScale = chart.timeScale();
      const subScale = rsiChart.timeScale();
      let syncing = false;
      mainScale.subscribeVisibleLogicalRangeChange((range) => {
        if (!range || syncing) return;
        syncing = true;
        subScale.setVisibleLogicalRange(range);
        syncing = false;
      });
      subScale.subscribeVisibleLogicalRangeChange((range) => {
        if (!range || syncing) return;
        syncing = true;
        mainScale.setVisibleLogicalRange(range);
        syncing = false;
      });
    }

    return () => {
      chart.remove();
      rsiChart?.remove();
    };
  }, [
    candles,
    chartType,
    locale,
    decimals,
    height,
    showSma20,
    showSma50,
    showBollinger,
    showRsi,
    theme,
  ]);

  return (
    <div className={cn("w-full", className)}>
      <div ref={containerRef} style={{ height }} className="w-full" aria-hidden="true" />
      {showRsi ? (
        <div className="mt-1 border-t border-line/60 pt-1">
          <div className="flex items-center justify-between px-1 text-[10px] text-muted">
            <span>RSI 14</span>
            <span>70 / 30</span>
          </div>
          <div ref={rsiRef} style={{ height: 120 }} aria-hidden="true" />
        </div>
      ) : null}
    </div>
  );
}
