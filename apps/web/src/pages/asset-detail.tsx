import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowLeft, BellPlus, ChartCandlestick, Info, Star } from "lucide-react";
import {
  ASSET_DEFINITIONS,
  DEFAULT_INTERVAL_BY_RANGE,
  PROVIDERS,
  RANGES,
  computeCandleStats,
  formatAge,
  formatCurrency,
  formatDateTime,
  formatNumber,
  formatUnit,
  getAsset,
  isAssetId,
  type AssetId,
  type ChartType,
  type Range,
} from "@mygold/shared";
import { SectionTitle } from "@/components/page-header";
import { AssetIcon } from "@/components/asset-icon";
import { ChangeIndicator } from "@/components/change-indicator";
import { StatusBadge, type DisplayStatus } from "@/components/status-badge";
import { Segmented } from "@/components/segmented";
import { EmptyState, ErrorState, NoConnectionState, SkeletonLine } from "@/components/states";
import { PriceChart } from "@/charts/price-chart";
import { ChartAttribution } from "@/components/chart-attribution";
import { useMarketStore, effectiveStatus, quoteAgeMs } from "@/stores/market";
import { useSettingsStore } from "@/stores/settings";
import { useNow } from "@/hooks/use-now";
import { api } from "@/lib/api";
import { absChangeOf, changeOf, decimalsOf, priceOf } from "@/lib/quotes";
import { cn } from "@/lib/utils";
import { NotFoundPage } from "@/pages/not-found";

const CHART_TYPES: ChartType[] = ["area", "line", "candles", "ohlc"];

export function AssetDetailPage() {
  const { assetId = "" } = useParams();
  const { t } = useTranslation();
  const now = useNow(1000);
  const [range, setRange] = useState<Range>("1D");
  const [chartType, setChartType] = useState<ChartType>("area");
  const [showSma20, setShowSma20] = useState(false);
  const [showSma50, setShowSma50] = useState(false);
  const [showBollinger, setShowBollinger] = useState(false);
  const [showRsi, setShowRsi] = useState(false);

  const currency = useSettingsStore((state) => state.currency);
  const locale = useSettingsStore((state) => state.locale);
  const theme = useSettingsStore((state) => state.theme);
  const watchlist = useSettingsStore((state) => state.watchlist);
  const toggleWatch = useSettingsStore((state) => state.toggleWatch);

  const quotes = useMarketStore((state) => state.quotes);
  const quote = isAssetId(assetId) ? quotes[assetId] : undefined;
  const socket = useMarketStore((state) => state.socket);

  const valid = isAssetId(assetId);
  const asset = valid ? getAsset(assetId) : null;
  const interval = DEFAULT_INTERVAL_BY_RANGE[range];

  const historyQuery = useQuery({
    queryKey: ["history", assetId, range, interval, currency],
    queryFn: ({ signal }) => api.history(assetId as AssetId, range, interval, currency, signal),
    enabled: valid,
    placeholderData: (previous) => previous,
    refetchInterval: range === "1D" ? 30_000 : false,
    staleTime: 15_000,
  });

  const yearQuery = useQuery({
    queryKey: ["history", assetId, "1Y", "1d", currency],
    queryFn: ({ signal }) => api.history(assetId as AssetId, "1Y", "1d", currency, signal),
    enabled: valid,
    staleTime: 10 * 60_000,
    retry: 1,
  });

  const dayQuery = useQuery({
    queryKey: ["history", assetId, "1D", "5m", currency],
    queryFn: ({ signal }) => api.history(assetId as AssetId, "1D", "5m", currency, signal),
    enabled: valid,
    staleTime: 2 * 60_000,
    retry: 1,
  });

  const stats = useMemo(() => {
    const dayCandles = dayQuery.data?.candles ?? [];
    const year = computeCandleStats(yearQuery.data?.candles ?? []);
    let dayHigh: number | null = null;
    let dayLow: number | null = null;
    for (const candle of dayCandles) {
      dayHigh = dayHigh == null ? candle.high : Math.max(dayHigh, candle.high);
      dayLow = dayLow == null ? candle.low : Math.min(dayLow, candle.low);
    }
    return {
      dayHigh,
      dayLow,
      high52w: year.high52w,
      low52w: year.low52w,
    };
  }, [dayQuery.data, yearQuery.data]);

  if (!valid || !asset) return <NotFoundPage />;

  const status: DisplayStatus = effectiveStatus(quote, socket, now);
  const age = quoteAgeMs(quote, now);
  const price = priceOf(quote, currency);
  const decimals = decimalsOf(asset);
  const watched = watchlist.includes(asset.id);
  const history = historyQuery.data;
  const candles = history?.candles ?? [];
  const otherCurrency = currency === "TRY" ? "USD" : "TRY";
  const otherPrice = priceOf(quote, otherCurrency);

  const unitLabel = formatUnit(asset.unit, locale);
  const lastUpdatedText =
    quote && quote.lastUpdated > 0 ? formatDateTime(quote.lastUpdated, locale) : "—";

  const related = ASSET_DEFINITIONS.filter(
    (item) => item.category === asset.category && item.id !== asset.id,
  ).slice(0, 4);

  const indicatorToggles = [
    {
      key: "sma20",
      label: t("asset.sma20"),
      active: showSma20,
      toggle: () => setShowSma20((v) => !v),
      color: "bg-gold",
    },
    {
      key: "sma50",
      label: t("asset.sma50"),
      active: showSma50,
      toggle: () => setShowSma50((v) => !v),
      color: "bg-info",
    },
    {
      key: "bollinger",
      label: t("asset.bollinger"),
      active: showBollinger,
      toggle: () => setShowBollinger((v) => !v),
      color: "bg-muted",
    },
    {
      key: "rsi",
      label: t("asset.rsi"),
      active: showRsi,
      toggle: () => setShowRsi((v) => !v),
      color: "bg-info",
    },
  ];

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs text-muted">
        <Link to="/" className="link inline-flex items-center gap-1">
          <ArrowLeft size={13} aria-hidden="true" />
          {t("asset.back")}
        </Link>
        <span aria-hidden="true">/</span>
        <span>
          {t(
            `market.${asset.category === "precious" ? "precious" : asset.category === "industrial" ? "industrial" : "reference"}`,
          )}
        </span>
        <span aria-hidden="true">/</span>
        <span className="text-fg">{asset.name[locale]}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className="card p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <AssetIcon symbol={asset.symbol} category={asset.category} size="lg" />
              <div className="min-w-0">
                <h2 className="mt-1 text-xl font-bold tracking-tight text-fg">
                  {asset.name[locale]}
                </h2>
                <p className="text-xs uppercase tracking-wider text-muted">
                  {asset.symbol} · {unitLabel}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <StatusBadge status={status} ageMs={age} delaySeconds={quote?.delaySeconds} />
                  <span className="text-[11px] text-muted">
                    {PROVIDERS[quote?.source ?? asset.primaryProvider].name}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleWatch(asset.id)}
                className={cn("btn text-xs", watched ? "border-gold/50 text-gold" : "")}
                aria-pressed={watched}
              >
                <Star size={14} aria-hidden="true" fill={watched ? "currentColor" : "none"} />
                {watched ? t("asset.removeWatch") : t("asset.addWatch")}
              </button>
              <Link to={`/alarms?asset=${asset.id}`} className="btn text-xs">
                <BellPlus size={14} aria-hidden="true" />
                {t("asset.createAlarm")}
              </Link>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-end gap-x-4 gap-y-2">
            <p className="num text-4xl font-bold tracking-tight text-fg">
              {formatCurrency(price, currency, locale, decimals)}
            </p>
            <span className="pb-1 text-sm text-muted">/ {unitLabel}</span>
            <ChangeIndicator
              pct={changeOf(quote, currency)}
              abs={absChangeOf(quote, currency)}
              locale={locale}
              decimals={asset.id === "USD_TRY" ? 4 : 2}
              size="lg"
              showAbs
              className="pb-1.5"
            />
          </div>
          <p className="num mt-1 text-xs text-muted">
            {otherPrice != null
              ? `${formatCurrency(otherPrice, otherCurrency, locale, decimals)} / ${unitLabel}`
              : "—"}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat
              label={t("asset.previousClose")}
              value={formatCurrency(
                currency === "TRY" ? quote?.previousCloseTry : quote?.previousCloseUsd,
                currency,
                locale,
                decimals,
              )}
            />
            <Stat
              label={t("asset.dayRange")}
              value={
                stats.dayLow != null && stats.dayHigh != null
                  ? `${formatNumber(stats.dayLow, locale, decimals)} – ${formatNumber(stats.dayHigh, locale, decimals)}`
                  : "—"
              }
            />
            <Stat
              label={t("asset.week52Range")}
              value={
                stats.low52w != null && stats.high52w != null
                  ? `${formatNumber(stats.low52w, locale, decimals)} – ${formatNumber(stats.high52w, locale, decimals)}`
                  : "—"
              }
            />
            <Stat
              label={t("asset.dataSource")}
              value={PROVIDERS[quote?.source ?? asset.primaryProvider].name}
            />
            <Stat
              label={t("asset.delay")}
              value={
                quote
                  ? quote.delaySeconds > 0
                    ? `${Math.round(quote.delaySeconds / 60)} ${t("common.minutesShort")}`
                    : `0 ${t("common.minutesShort")}`
                  : "—"
              }
            />
            <Stat label={t("common.lastUpdate")} value={lastUpdatedText} mono={false} />
          </div>
        </div>

        <div className="card p-5">
          <SectionTitle>{t("asset.overview")}</SectionTitle>
          <p className="text-sm leading-relaxed text-muted">{asset.description[locale]}</p>
          <div className="divider my-4" />
          <dl className="space-y-2 text-xs">
            <Row label={t("common.lastUpdate")} value={quote ? formatAge(age, locale) : "—"} />
            <Row
              label={t("asset.lastTick")}
              value={quote ? formatDateTime(quote.lastUpdated, locale) : "—"}
            />
            <Row label={t("converter.unit")} value={unitLabel} />
            <Row
              label={t("common.source")}
              value={PROVIDERS[quote?.source ?? asset.primaryProvider].name}
            />
          </dl>
          {history?.convertedWithFx ? (
            <p className="mt-4 flex gap-2 rounded-lg border border-line bg-raised/50 p-2.5 text-[11px] leading-relaxed text-muted">
              <Info size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
              {t("asset.convertedNote")}
            </p>
          ) : null}
        </div>
      </div>

      <div className="card mt-4 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-fg">{t("asset.chart")}</h3>
            <p className="num mt-0.5 text-[11px] text-muted">
              {history
                ? `${history.candles.length} × ${history.interval} · ${PROVIDERS[history.source].name}`
                : "—"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
            <Segmented
              ariaLabel={t("asset.chartType")}
              size="sm"
              value={chartType}
              onChange={setChartType}
              options={CHART_TYPES.map((type) => ({
                value: type,
                label: t(`asset.${type}`),
              }))}
            />
          </div>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] text-muted">{t("asset.indicators")}:</span>
          {indicatorToggles.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={item.toggle}
              aria-pressed={item.active}
              className={cn("chip", item.active ? "chip-active" : "hover:text-fg")}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", item.color)} aria-hidden="true" />
              {item.label}
            </button>
          ))}
        </div>

        {historyQuery.isLoading ? (
          <div className="space-y-3 py-12" aria-hidden="true">
            <SkeletonLine className="h-4 w-32" />
            <div className="skeleton h-[320px] w-full" />
          </div>
        ) : historyQuery.isError ? (
          <ErrorState
            onRetry={() => void historyQuery.refetch()}
            retrying={historyQuery.isFetching}
          />
        ) : socket === "closed" && candles.length === 0 && !history ? (
          <NoConnectionState onRetry={() => void historyQuery.refetch()} />
        ) : candles.length === 0 ? (
          <EmptyState
            title={t("asset.noHistory")}
            description={history?.note ? history.note[locale] : t("asset.noHistoryHint")}
            icon={<ChartCandlestick size={20} aria-hidden="true" />}
            action={
              <button
                type="button"
                className="btn text-xs"
                onClick={() => void historyQuery.refetch()}
              >
                {t("common.retry")}
              </button>
            }
          />
        ) : (
          <>
            <PriceChart
              candles={candles}
              chartType={chartType}
              locale={locale}
              decimals={decimals}
              height={340}
              showSma20={showSma20}
              showSma50={showSma50}
              showBollinger={showBollinger}
              showRsi={showRsi}
              theme={theme}
            />
            <ChartAttribution />
            {history?.note ? (
              <p className="mt-2 flex gap-2 text-[11px] leading-relaxed text-warning">
                <Info size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                {history.note[locale]}
              </p>
            ) : null}
          </>
        )}
      </div>

      {related.length ? (
        <div className="mt-6">
          <SectionTitle>{t("asset.related")}</SectionTitle>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {related.map((item) => {
              const relatedQuote = quotes[item.id];
              const relatedStatus = effectiveStatus(relatedQuote, socket, now);
              return (
                <Link
                  key={item.id}
                  to={`/asset/${item.id}`}
                  className="card-raised flex items-center gap-2.5 p-3 transition hover:border-accent/40"
                >
                  <AssetIcon symbol={item.symbol} category={item.category} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-fg">{item.name[locale]}</p>
                    <p className="num text-[11px] text-muted">
                      {formatCurrency(
                        priceOf(relatedQuote, currency),
                        currency,
                        locale,
                        item.decimals,
                      )}
                    </p>
                  </div>
                  <StatusBadge status={relatedStatus} showDot={false} />
                </Link>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Stat({ label, value, mono = true }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="rounded-lg border border-line/70 bg-raised/40 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wider text-muted">{label}</p>
      <p className={cn("mt-1 truncate text-sm font-medium text-fg", mono && "num")}>{value}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="num max-w-[60%] text-right font-medium text-fg">{value}</dd>
    </div>
  );
}
