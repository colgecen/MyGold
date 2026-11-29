import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

/**
 * Lightweight Charts is Apache-2.0 and its notice asks for a visible link to
 * TradingView wherever a chart is rendered. This keeps that credit readable
 * instead of relying on the library's low-contrast corner glyph.
 */
export function ChartAttribution({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <p className={cn("mt-2 text-[10px] leading-relaxed text-muted/70", className)}>
      {t("common.chartBy")}{" "}
      <a
        href="https://www.tradingview.com/"
        target="_blank"
        rel="noreferrer noopener"
        className="underline decoration-dotted underline-offset-2 transition hover:text-fg"
      >
        TradingView Lightweight Charts™
      </a>{" "}
      · Apache-2.0
    </p>
  );
}
