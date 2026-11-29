import { useEffect, useRef } from "react";
import { ColorType, CrosshairMode, createChart, type UTCTimestamp } from "lightweight-charts";
import { formatNumber, type Locale } from "@mygold/shared";
import type { TimedValue } from "@mygold/shared";

export interface CompareSeries {
  id: string;
  label: string;
  color: string;
  points: TimedValue[];
}

export function comparePalette(theme: string): string[] {
  if (theme === "white") {
    return ["#b3195c", "#8a6a12", "#17689d", "#14784a"];
  }
  return ["#ff5fa2", "#f5c451", "#5bc0eb", "#3ddc97"];
}

export function CompareChart({
  series,
  height = 360,
  locale,
  theme,
}: {
  series: CompareSeries[];
  height?: number;
  locale: Locale;
  theme: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || series.length === 0) return;
    const styles = getComputedStyle(document.documentElement);
    const triple = (name: string) => styles.getPropertyValue(name).trim().replace(/\s+/g, " ");
    const rgb = (name: string, alpha = 1) => {
      const [r = 0, g = 0, b = 0] = triple(name).split(" ").map(Number);
      return alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`;
    };
    const line = rgb("--line", 0.5);
    const cutoff = series.reduce(
      (min, item) => Math.min(min, item.points[0]?.time ?? Number.POSITIVE_INFINITY),
      Number.POSITIVE_INFINITY,
    );

    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: rgb("--muted"),
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: 11,
        attributionLogo: false,
      },
      grid: { vertLines: { color: line }, horzLines: { color: line } },
      rightPriceScale: {
        borderColor: line,
        scaleMargins: { top: 0.1, bottom: 0.1 },
      },
      timeScale: {
        borderColor: line,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 4,
        fixLeftEdge: true,
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: rgb("--accent"), style: 3, labelBackgroundColor: rgb("--accent") },
        horzLine: { color: rgb("--accent"), style: 3, labelBackgroundColor: rgb("--accent") },
      },
      localization: {
        locale: locale === "tr" ? "tr-TR" : "en-US",
        priceFormatter: (value: number) => formatNumber(value, locale, 1),
      },
      handleScroll: { vertTouchDrag: false },
    });

    series.forEach((item, index) => {
      const lineSeries = chart.addLineSeries({
        color: item.color,
        lineWidth: 2,
        priceLineVisible: false,
        // Three series often end within a point of each other, so the axis
        // labels stacked into a smudge. The legend prints name and latest
        // value; leaving the title off removes the label entirely.
        lastValueVisible: false,
      });
      lineSeries.setData(
        item.points
          .filter((point) => point.time >= cutoff)
          .map((point) => ({ time: point.time as UTCTimestamp, value: point.value })),
      );
      if (index === 0) {
        lineSeries.createPriceLine({
          price: 100,
          color: line,
          lineWidth: 1,
          lineStyle: 2,
          axisLabelVisible: false,
          title: "100",
        });
      }
    });

    chart.timeScale().fitContent();

    return () => chart.remove();
  }, [series, height, locale, theme]);

  return <div ref={containerRef} style={{ height }} className="w-full" aria-hidden="true" />;
}
