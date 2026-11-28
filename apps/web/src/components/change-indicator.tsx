import { useTranslation } from "react-i18next";
import { formatPercent, formatSignedNumber, type Locale } from "@mygold/shared";
import { cn } from "@/lib/utils";

interface ChangeIndicatorProps {
  pct: number | null | undefined;
  abs?: number | null;
  locale: Locale;
  decimals?: number;
  showAbs?: boolean;
  className?: string;
  size?: "sm" | "md" | "lg";
}

const SIZE = {
  sm: "text-xs",
  md: "text-sm",
  lg: "text-lg font-semibold",
};

export function ChangeIndicator({
  pct,
  abs,
  locale,
  decimals = 2,
  showAbs = false,
  className,
  size = "md",
}: ChangeIndicatorProps) {
  const { t } = useTranslation();
  const value = pct;
  const direction = value == null || value === 0 ? "flat" : value > 0 ? "up" : "down";
  const arrow = direction === "up" ? "▲" : direction === "down" ? "▼" : "■";
  const tone =
    direction === "up" ? "text-positive" : direction === "down" ? "text-negative" : "text-muted";
  const aria =
    direction === "up"
      ? t("market.gainers")
      : direction === "down"
        ? t("market.losers")
        : t("common.unknown");
  return (
    <span
      className={cn(
        "num inline-flex items-baseline gap-1 font-medium",
        tone,
        SIZE[size],
        className,
      )}
      title={`${aria}: ${formatPercent(value, locale, decimals)}`}
    >
      <span aria-hidden="true" className="text-[0.8em] leading-none">
        {arrow}
      </span>
      <span>{formatPercent(value, locale, decimals)}</span>
      {showAbs && abs != null ? (
        <span className="text-[0.85em] opacity-80">
          ({formatSignedNumber(abs, locale, decimals)})
        </span>
      ) : null}
      <span className="sr-only">{aria}</span>
    </span>
  );
}
