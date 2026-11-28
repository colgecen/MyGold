import { useId } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

interface SparklineProps {
  values: number[];
  width?: number;
  height?: number;
  className?: string;
  label?: string;
}

export function Sparkline({ values, width = 104, height = 32, className, label }: SparklineProps) {
  const { t } = useTranslation();
  const gradientId = useId();
  const points = values.filter((value) => Number.isFinite(value));
  if (points.length < 2) {
    return (
      <svg
        width={width}
        height={height}
        className={cn("text-muted/40", className)}
        role="img"
        aria-label={label ?? t("common.noData")}
      >
        <line
          x1={2}
          x2={width - 2}
          y1={height / 2}
          y2={height / 2}
          stroke="currentColor"
          strokeDasharray="3 4"
          strokeWidth={1.5}
        />
      </svg>
    );
  }
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const pad = 2;
  const stepX = (width - pad * 2) / (points.length - 1);
  const coords = points.map((value, index) => {
    const x = pad + index * stepX;
    const y = height - pad - ((value - min) / span) * (height - pad * 2);
    return [x, y] as const;
  });
  const path = coords
    .map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`)
    .join(" ");
  const area = `${path} L${width - pad},${height} L${pad},${height} Z`;
  const rising = (points[points.length - 1] ?? 0) >= (points[0] ?? 0);
  const tone = rising ? "text-positive" : "text-negative";
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={cn(tone, className)}
      role="img"
      aria-label={label ?? (rising ? t("market.gainers") : t("market.losers"))}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradientId})`} />
      <path d={path} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinejoin="round" />
      <circle
        cx={coords[coords.length - 1]?.[0]}
        cy={coords[coords.length - 1]?.[1]}
        r={2.2}
        fill="currentColor"
      />
    </svg>
  );
}
