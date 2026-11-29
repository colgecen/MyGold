import { useMemo, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { GitCompareArrows, Info, X } from "lucide-react";
import {
  ASSET_DEFINITIONS,
  DEFAULT_INTERVAL_BY_RANGE,
  RANGES,
  correlationFromSeries,
  formatCurrency,
  formatNumber,
  formatPercent,
  getAsset,
  isAssetId,
  normalizeSeries,
  type AssetId,
  type Range,
} from "@mygold/shared";
import type { TimedValue } from "@mygold/shared";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { AssetIcon } from "@/components/asset-icon";
import { ChangeIndicator } from "@/components/change-indicator";
import { EmptyState, ErrorState, SkeletonLine } from "@/components/states";
import { CompareChart, comparePalette, type CompareSeries } from "@/charts/compare-chart";
import { ChartAttribution } from "@/components/chart-attribution";
import { useMarketStore } from "@/stores/market";
import { useSettingsStore } from "@/stores/settings";
import { useToastStore } from "@/stores/toast";
import { api } from "@/lib/api";
import { decimalsOf } from "@/lib/quotes";
import { cn } from "@/lib/utils";

const DEFAULT_SELECTION: AssetId[] = ["GRAM_ALTIN", "ONS_ALTIN", "GUMUS"];
const MAX_SELECTION = 4;

export function ComparePage() {
  const { t } = useTranslation();
  const locale = useSettingsStore((state) => state.locale);
  const currency = useSettingsStore((state) => state.currency);
  const theme = useSettingsStore((state) => state.theme);
  const pushToast = useToastStore((state) => state.push);
  const socket = useMarketStore((state) => state.socket);

  const [selected, setSelected] = useState<AssetId[]>(DEFAULT_SELECTION);
  const [range, setRange] = useState<Range>("1M");
  const interval = DEFAULT_INTERVAL_BY_RANGE[range];
  const palette = comparePalette(theme);

  const results = useQueries({
    queries: selected.map((assetId) => ({
      queryKey: ["history", assetId, range, interval, currency],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api.history(assetId, range, interval, currency, signal),
      staleTime: 60_000,
      retry: 1,
    })),
  });

  const toggle = (assetId: AssetId) => {
    setSelected((current) => {
      if (current.includes(assetId)) {
        return current.filter((id) => id !== assetId);
      }
      if (current.length >= MAX_SELECTION) {
        pushToast({ kind: "warning", title: t("compare.maxAssets") });
        return current;
      }
      return [...current, assetId];
    });
  };

  const entries = useMemo(
    () =>
      selected.map((assetId, index) => {
        const result = results[index];
        const asset = getAsset(assetId);
        const candles = result?.data?.candles ?? [];
        const raw: TimedValue[] = candles.map((candle) => ({
          time: candle.time,
          value: candle.close,
        }));
        const points = normalizeSeries(raw);
        const first = candles[0]?.close;
        const last = candles[candles.length - 1]?.close;
        const periodReturn =
          first != null && last != null && first !== 0 ? ((last - first) / first) * 100 : null;
        const highs = candles.map((candle) => candle.high);
        const lows = candles.map((candle) => candle.low);
        return {
          assetId,
          asset,
          color: palette[index] ?? palette[0] ?? "#ff5fa2",
          raw,
          points,
          periodReturn,
          high: highs.length ? Math.max(...highs) : null,
          low: lows.length ? Math.min(...lows) : null,
          status: result?.data?.status,
          isLoading: result?.isLoading ?? false,
          isError: result?.isError ?? false,
          note: result?.data?.note,
        };
      }),
    [selected, results, palette],
  );

  const chartSeries: CompareSeries[] = entries
    .filter((entry) => entry.points.length > 1)
    .map((entry) => ({
      id: entry.assetId,
      label: entry.asset.shortName[locale],
      color: entry.color,
      points: entry.points,
    }));

  const correlations = useMemo(() => {
    const pairs: Array<{
      a: (typeof entries)[number];
      b: (typeof entries)[number];
      value: number | null;
    }> = [];
    for (let i = 0; i < entries.length; i += 1) {
      for (let j = i + 1; j < entries.length; j += 1) {
        const a = entries[i];
        const b = entries[j];
        if (!a || !b) continue;
        pairs.push({ a, b, value: correlationFromSeries(a.raw, b.raw) });
      }
    }
    return pairs;
  }, [entries]);

  const loading = results.some((result) => result.isLoading);
  const allError = results.length > 0 && results.every((result) => result.isError);
  const best = [...entries]
    .filter((entry) => entry.periodReturn != null)
    .sort((a, b) => (b.periodReturn ?? 0) - (a.periodReturn ?? 0));

  return (
    <div>
      <PageHeader
        title={t("compare.title")}
        subtitle={t("compare.subtitle")}
        meta={<span className="chip">{selected.length}/4</span>}
      />

      <div className="card mb-4 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitle className="mb-0">{t("compare.selectAssets")}</SectionTitle>
          <div
            role="group"
            aria-label={t("compare.range")}
            className="inline-flex flex-wrap gap-0.5 rounded-lg border border-line bg-bg/50 p-0.5"
          >
            {RANGES.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setRange(item)}
                aria-pressed={range === item}
                className={cn(
                  "rounded-md px-2 py-1 text-[11px] font-medium transition",
                  range === item ? "bg-accent text-[rgb(var(--bg))]" : "text-muted hover:text-fg",
                )}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {ASSET_DEFINITIONS.filter((asset) => isAssetId(asset.id)).map((asset) => {
            const active = selected.includes(asset.id);
            const colorIndex = selected.indexOf(asset.id);
            return (
              <button
                key={asset.id}
                type="button"
                onClick={() => toggle(asset.id)}
                aria-pressed={active}
                className={cn("chip gap-1.5", active ? "chip-active" : "hover:text-fg")}
              >
                {active ? (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: palette[colorIndex] ?? palette[0] }}
                    aria-hidden="true"
                  />
                ) : (
                  <span className="h-2 w-2 rounded-full border border-line" aria-hidden="true" />
                )}
                {asset.shortName[locale]}
                {active ? <X size={11} aria-hidden="true" className="opacity-70" /> : null}
              </button>
            );
          })}
        </div>
        {selected.length < 2 ? (
          <p className="mt-3 text-xs text-warning">{t("compare.selectAtLeastTwo")}</p>
        ) : null}
      </div>

      {allError ? (
        <div className="card">
          <ErrorState
            onRetry={() => results.forEach((result) => void result.refetch())}
            retrying={results.some((result) => result.isFetching)}
          />
        </div>
      ) : selected.length < 2 ? (
        <div className="card">
          <EmptyState
            title={t("compare.selectAtLeastTwo")}
            description={t("compare.needTwo")}
            icon={<GitCompareArrows size={20} aria-hidden="true" />}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="card p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-fg">{t("compare.chartTitle")}</h2>
                <p className="text-[11px] text-muted">{t("compare.normalizedNote")}</p>
              </div>
              <div className="flex flex-wrap gap-3">
                {chartSeries.map((series) => {
                  const last = series.points[series.points.length - 1]?.value;
                  return (
                    <span
                      key={series.id}
                      className="flex items-center gap-1.5 text-[11px] text-muted"
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: series.color }}
                        aria-hidden="true"
                      />
                      {series.label}
                      {last != null ? (
                        <span className="num text-fg">{formatNumber(last, locale, 1)}</span>
                      ) : null}
                    </span>
                  );
                })}
              </div>
            </div>

            {loading ? (
              <div className="space-y-3 py-10" aria-hidden="true">
                <SkeletonLine className="h-3 w-40" />
                <div className="skeleton h-[300px] w-full" />
              </div>
            ) : chartSeries.length < 2 ? (
              <EmptyState
                title={t("compare.noHistory")}
                description={t("compare.insufficientData")}
              />
            ) : (
              <>
                <CompareChart series={chartSeries} locale={locale} theme={theme} height={340} />
                <ChartAttribution />
              </>
            )}

            {socket === "closed" ? (
              <p className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[11px] text-danger">
                {t("status.noConnectionHint")}
              </p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <div className="card overflow-hidden">
              <div className="border-b border-line/70 px-4 py-3">
                <h2 className="text-sm font-semibold text-fg">{t("compare.performance")}</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px] text-sm">
                  <thead>
                    <tr className="border-b border-line/70 text-left text-[11px] uppercase tracking-wider text-muted">
                      <th className="px-4 py-2 font-medium">{t("compare.tableAsset")}</th>
                      <th className="px-4 py-2 text-right font-medium">
                        {t("compare.tableReturn")}
                      </th>
                      <th className="px-4 py-2 text-right font-medium">{t("compare.tableHigh")}</th>
                      <th className="px-4 py-2 text-right font-medium">{t("compare.tableLow")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map((entry) => (
                      <tr key={entry.assetId} className="table-row">
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-2">
                            <AssetIcon
                              symbol={entry.asset.symbol}
                              category={entry.asset.category}
                              size="sm"
                            />
                            <span className="font-medium text-fg">{entry.asset.name[locale]}</span>
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          {entry.periodReturn == null ? (
                            <span className="text-muted">—</span>
                          ) : (
                            <ChangeIndicator pct={entry.periodReturn} locale={locale} size="sm" />
                          )}
                        </td>
                        <td className="num px-4 py-2.5 text-right text-fg">
                          {formatCurrency(entry.high, currency, locale, decimalsOf(entry.asset))}
                        </td>
                        <td className="num px-4 py-2.5 text-right text-fg">
                          {formatCurrency(entry.low, currency, locale, decimalsOf(entry.asset))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {best.length >= 2 ? (
                <div className="grid grid-cols-2 gap-3 border-t border-line/70 px-4 py-3 text-xs">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted">
                      {t("compare.strongest")}
                    </p>
                    <p className="mt-0.5 font-medium text-positive">
                      {best[0]?.asset.shortName[locale]} ·{" "}
                      {formatPercent(best[0]?.periodReturn, locale)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted">
                      {t("compare.weakest")}
                    </p>
                    <p className="mt-0.5 font-medium text-negative">
                      {best[best.length - 1]?.asset.shortName[locale]} ·{" "}
                      {formatPercent(best[best.length - 1]?.periodReturn, locale)}
                    </p>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="card overflow-hidden">
              <div className="border-b border-line/70 px-4 py-3">
                <h2 className="text-sm font-semibold text-fg">{t("compare.correlation")}</h2>
                <p className="mt-0.5 flex items-start gap-1 text-[11px] leading-relaxed text-muted">
                  <Info size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
                  {t("compare.correlationHint")}
                </p>
              </div>
              <ul className="divide-y divide-line/60">
                {correlations.length === 0 ? (
                  <li className="px-4 py-6 text-center text-xs text-muted">
                    {t("compare.selectAtLeastTwo")}
                  </li>
                ) : (
                  correlations.map((pair) => (
                    <li
                      key={`${pair.a.assetId}-${pair.b.assetId}`}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                    >
                      <span className="min-w-0 truncate text-muted">
                        {pair.a.asset.shortName[locale]} / {pair.b.asset.shortName[locale]}
                      </span>
                      <span
                        className={cn(
                          "num font-semibold",
                          pair.value == null
                            ? "text-muted"
                            : pair.value > 0.5
                              ? "text-positive"
                              : pair.value < -0.3
                                ? "text-negative"
                                : "text-fg",
                        )}
                      >
                        {pair.value == null
                          ? t("compare.insufficientData")
                          : formatNumber(pair.value, locale, 2)}
                      </span>
                    </li>
                  ))
                )}
              </ul>
              <div className="border-t border-line/70 px-4 py-3 text-[11px] text-muted">
                {t("compare.correlationValue")}: −1 … +1
              </div>
            </div>
          </div>

          {entries.some((entry) => entry.isError) ? (
            <p className="text-xs text-warning">
              {t("common.errorBody")}{" "}
              <button
                type="button"
                className="link"
                onClick={() => results.forEach((result) => void result.refetch())}
              >
                {t("common.retry")}
              </button>
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
