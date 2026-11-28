import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ChevronRight, Gem, Info, Search, Sparkles, Star } from "lucide-react";
import {
  ASSET_DEFINITIONS,
  formatAge,
  formatCurrency,
  formatUnit,
  type AssetCategory,
  type AssetDefinition,
  type AssetQuote,
} from "@mygold/shared";
import { PageHeader } from "@/components/page-header";
import { AssetCard } from "@/components/asset-card";
import { AssetIcon } from "@/components/asset-icon";
import { ChangeIndicator } from "@/components/change-indicator";
import { Sparkline } from "@/components/sparkline";
import { StatusBadge, type DisplayStatus } from "@/components/status-badge";
import { Segmented } from "@/components/segmented";
import { EmptyState, ErrorState, NoConnectionState, TableSkeleton } from "@/components/states";
import { useMarketStore, effectiveStatus, quoteAgeMs } from "@/stores/market";
import { useSettingsStore } from "@/stores/settings";
import { useNow } from "@/hooks/use-now";
import { api } from "@/lib/api";
import { changeOf, decimalsOf, priceOf } from "@/lib/quotes";
import { cn } from "@/lib/utils";

const FEATURED = ["GRAM_ALTIN", "ONS_ALTIN", "GUMUS", "USD_TRY"] as const;

type CategoryFilter = "all" | Exclude<AssetCategory, "reference"> | "reference";

const CATEGORY_ORDER: Record<AssetCategory, number> = {
  precious: 0,
  industrial: 1,
  reference: 2,
};

export function MarketPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const now = useNow(1000);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<CategoryFilter>("all");

  const quotes = useMarketStore((state) => state.quotes);
  const socket = useMarketStore((state) => state.socket);
  const mode = useMarketStore((state) => state.mode);

  const currency = useSettingsStore((state) => state.currency);
  const locale = useSettingsStore((state) => state.locale);
  const watchlist = useSettingsStore((state) => state.watchlist);
  const toggleWatch = useSettingsStore((state) => state.toggleWatch);

  const snapshotQuery = useQuery({
    queryKey: ["snapshot"],
    queryFn: ({ signal }) => api.snapshot(signal),
    retry: 1,
    staleTime: 10_000,
  });

  const hasQuotes = Object.keys(quotes).length > 0;

  const assets = useMemo(() => {
    const term = search.trim().toLocaleLowerCase(locale === "tr" ? "tr-TR" : "en-US");
    return ASSET_DEFINITIONS.filter((asset) => {
      if (category !== "all" && asset.category !== category) return false;
      if (!term) return true;
      const haystack = [
        asset.name.tr,
        asset.name.en,
        asset.shortName.tr,
        asset.shortName.en,
        asset.symbol,
        asset.id,
      ]
        .join(" ")
        .toLocaleLowerCase(locale === "tr" ? "tr-TR" : "en-US");
      return haystack.includes(term);
    }).sort((a, b) => CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category]);
  }, [category, search, locale]);

  const featured = FEATURED.map((id) => ASSET_DEFINITIONS.find((asset) => asset.id === id)).filter(
    (asset): asset is AssetDefinition => Boolean(asset),
  );

  const watchedAssets = watchlist
    .map((id) => ASSET_DEFINITIONS.find((asset) => asset.id === id))
    .filter((asset): asset is AssetDefinition => Boolean(asset))
    .slice(0, 8);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && document.activeElement?.hasAttribute("data-search-input")) {
        setSearch("");
        (document.activeElement as HTMLElement).blur();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const statusFor = (quote: AssetQuote | undefined): DisplayStatus =>
    effectiveStatus(quote, socket, now);

  if (!hasQuotes && socket === "closed") {
    if (snapshotQuery.isError) {
      return (
        <div className="card mt-10">
          <ErrorState
            onRetry={() => void snapshotQuery.refetch()}
            retrying={snapshotQuery.isFetching}
          />
        </div>
      );
    }
    return (
      <div className="card mt-10">
        <NoConnectionState onRetry={() => void snapshotQuery.refetch()} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("market.title")}
        subtitle={t("market.subtitle")}
        meta={
          mode === "mock" ? (
            <span className="badge badge-demo">{t("market.modeDemo")}</span>
          ) : (
            <StatusBadge
              status={socket === "open" ? "live" : "no_connection"}
              showDot
              className="normal-case"
            />
          )
        }
        actions={
          <>
            <Link to="/diamond" className="btn text-xs">
              <Gem size={14} aria-hidden="true" />
              {t("nav.diamond")}
            </Link>
            <Link to="/compare" className="btn text-xs">
              <Sparkles size={14} aria-hidden="true" />
              {t("nav.compare")}
            </Link>
          </>
        }
      />

      {mode === "mock" ? (
        <div className="mb-5 flex flex-wrap items-start gap-3 rounded-xl border border-accent/30 bg-accent/8 px-3.5 py-3 text-xs text-muted">
          <Info size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
          <p className="min-w-0 flex-1 leading-relaxed">{t("market.modeDemoHint")}</p>
          <Link to="/settings" className="link shrink-0 font-medium">
            {t("settings.keys")} →
          </Link>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {!hasQuotes && socket === "connecting"
          ? Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="card h-[130px] animate-pulse p-4" aria-hidden="true">
                <div className="skeleton mb-3 h-3 w-24" />
                <div className="skeleton mb-2 h-6 w-32" />
                <div className="skeleton h-3 w-20" />
              </div>
            ))
          : featured.map((asset) => (
              <AssetCard
                key={asset.id}
                asset={asset}
                quote={quotes[asset.id]}
                currency={currency}
                locale={locale}
                status={statusFor(quotes[asset.id])}
                now={now}
              />
            ))}
      </div>

      <div className="mt-8">
        <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative w-full lg:max-w-sm">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              data-search-input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t("market.searchPlaceholder")}
              aria-label={t("market.searchPlaceholder")}
              className="input pl-9"
              autoComplete="off"
            />
          </div>
          <Segmented
            ariaLabel={t("common.search")}
            value={category}
            onChange={(value) => setCategory(value as CategoryFilter)}
            options={[
              { value: "all", label: t("common.all") },
              { value: "precious", label: t("market.precious") },
              { value: "industrial", label: t("market.industrial") },
              { value: "reference", label: t("market.reference") },
            ]}
          />
        </div>

        <div className="card overflow-hidden">
          {!hasQuotes && socket === "connecting" ? (
            <TableSkeleton rows={8} />
          ) : assets.length === 0 ? (
            <EmptyState
              title={t("market.noResults")}
              description={t("market.noResultsHint")}
              icon={<Search size={20} aria-hidden="true" />}
              action={
                <button
                  type="button"
                  className="btn text-xs"
                  onClick={() => {
                    setSearch("");
                    setCategory("all");
                  }}
                >
                  {t("common.all")}
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <caption className="sr-only">{t("market.title")}</caption>
                <thead>
                  <tr className="border-b border-line/70 text-left">
                    <th
                      scope="col"
                      className="px-4 py-3 text-[11px] font-medium uppercase tracking-wider text-muted"
                    >
                      {t("market.tableAsset")}
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-muted"
                    >
                      {t("market.tablePrice")}
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-muted"
                    >
                      {t("market.tableChange")}
                    </th>
                    <th
                      scope="col"
                      className="hidden px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-muted md:table-cell"
                    >
                      {t("market.tableTrend")}
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-right text-[11px] font-medium uppercase tracking-wider text-muted"
                    >
                      {t("market.tableUpdated")}
                    </th>
                    <th scope="col" className="w-12 px-2 py-3">
                      <span className="sr-only">{t("common.add")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {assets.map((asset) => {
                    const quote = quotes[asset.id];
                    const status = statusFor(quote);
                    const watched = watchlist.includes(asset.id);
                    const age = quoteAgeMs(quote, now);
                    return (
                      <tr
                        key={asset.id}
                        className="table-row cursor-pointer focus-within:bg-raised/40"
                        onClick={() => navigate(`/asset/${asset.id}`)}
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <AssetIcon symbol={asset.symbol} category={asset.category} size="sm" />
                            <div className="min-w-0">
                              <Link
                                to={`/asset/${asset.id}`}
                                className="block truncate font-medium text-fg hover:text-accent"
                                onClick={(event) => event.stopPropagation()}
                              >
                                {asset.name[locale]}
                              </Link>
                              <p className="truncate text-[11px] text-muted">
                                {formatUnit(asset.unit, locale)} · {asset.symbol}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="num px-4 py-3 text-right font-semibold text-fg">
                          {formatCurrency(
                            priceOf(quote, currency),
                            currency,
                            locale,
                            decimalsOf(asset),
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <ChangeIndicator
                            pct={changeOf(quote, currency)}
                            locale={locale}
                            size="sm"
                          />
                        </td>
                        <td className="hidden px-4 py-3 md:table-cell">
                          <div className="flex justify-end">
                            <Sparkline
                              values={quote?.sparkline ?? []}
                              width={82}
                              height={26}
                              label={`${asset.name[locale]} trend`}
                            />
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex flex-col items-end gap-1">
                            <StatusBadge
                              status={status}
                              ageMs={age}
                              delaySeconds={quote?.delaySeconds}
                            />
                            <span className="num text-[10px] text-muted">
                              {Number.isFinite(age) ? formatAge(age, locale) : "—"}
                            </span>
                          </div>
                        </td>
                        <td className="px-2 py-3">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              toggleWatch(asset.id);
                            }}
                            className={cn(
                              "rounded-md p-1.5 transition",
                              watched ? "text-gold" : "text-muted/60 hover:text-gold",
                            )}
                            aria-label={watched ? t("market.unwatch") : t("market.watch")}
                            aria-pressed={watched}
                          >
                            <Star
                              size={16}
                              aria-hidden="true"
                              fill={watched ? "currentColor" : "none"}
                            />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {watchedAssets.length > 0 ? (
        <div className="mt-8">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-fg">{t("nav.watchlist")}</h3>
            <Link to="/watchlist" className="link inline-flex items-center gap-1 text-xs">
              {t("watchlist.edit")} <ChevronRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {watchedAssets.map((asset) => (
              <Link
                key={asset.id}
                to={`/asset/${asset.id}`}
                className="card-raised flex items-center justify-between gap-3 px-3 py-2.5 transition hover:border-accent/40"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-fg">{asset.name[locale]}</p>
                  <p className="num text-[11px] text-muted">
                    {formatCurrency(
                      priceOf(quotes[asset.id], currency),
                      currency,
                      locale,
                      decimalsOf(asset),
                    )}
                  </p>
                </div>
                <ChangeIndicator
                  pct={changeOf(quotes[asset.id], currency)}
                  locale={locale}
                  size="sm"
                />
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
