import { Link } from "react-router-dom";
import { Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  formatAge,
  formatCurrency,
  formatUnit,
  PROVIDERS,
  type AssetDefinition,
  type AssetQuote,
  type Currency,
  type Locale,
} from "@mygold/shared";
import { AssetIcon } from "@/components/asset-icon";
import { ChangeIndicator } from "@/components/change-indicator";
import { Sparkline } from "@/components/sparkline";
import { StatusBadge, type DisplayStatus } from "@/components/status-badge";
import { useSettingsStore } from "@/stores/settings";
import { cn } from "@/lib/utils";
import { changeOf, decimalsOf, priceOf } from "@/lib/quotes";

export function AssetCard({
  asset,
  quote,
  currency,
  locale,
  status,
  now,
}: {
  asset: AssetDefinition;
  quote?: AssetQuote;
  currency: Currency;
  locale: Locale;
  status: DisplayStatus;
  now: number;
}) {
  const { t } = useTranslation();
  const watchlist = useSettingsStore((state) => state.watchlist);
  const toggleWatch = useSettingsStore((state) => state.toggleWatch);
  const watched = watchlist.includes(asset.id);
  const price = priceOf(quote, currency);
  const age = quote && quote.lastUpdated > 0 ? now - quote.lastUpdated : Infinity;

  return (
    <div className="card group relative overflow-hidden p-4 transition hover:border-accent/40">
      <Link
        to={`/asset/${asset.id}`}
        className="absolute inset-0 z-0 rounded-2xl"
        aria-label={`${asset.name[locale]} — ${t("market.openDetail")}`}
      />
      <div className="pointer-events-none relative z-10">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <AssetIcon symbol={asset.symbol} category={asset.category} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-fg">{asset.name[locale]}</p>
              <p className="text-[11px] text-muted">
                {formatUnit(asset.unit, locale)} · {quote ? PROVIDERS[quote.source].name : "—"}
              </p>
            </div>
          </div>
          <div className="pointer-events-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => toggleWatch(asset.id)}
              className={cn(
                "rounded-md p-1.5 transition",
                watched ? "text-gold" : "text-muted/60 hover:text-gold",
              )}
              aria-label={watched ? t("market.unwatch") : t("market.watch")}
              aria-pressed={watched}
            >
              <Star size={15} aria-hidden="true" fill={watched ? "currentColor" : "none"} />
            </button>
          </div>
        </div>

        <div className="mt-3 flex items-end justify-between gap-3">
          <div>
            <p className="num text-xl font-bold tracking-tight text-fg">
              {formatCurrency(price, currency, locale, decimalsOf(asset))}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <ChangeIndicator pct={changeOf(quote, currency)} locale={locale} size="sm" />
              <StatusBadge status={status} ageMs={age} delaySeconds={quote?.delaySeconds} />
            </div>
          </div>
          <div className="shrink-0">
            <Sparkline values={quote?.sparkline ?? []} width={84} height={28} />
            <p className="num mt-1 text-right text-[10px] text-muted">
              {Number.isFinite(age) ? formatAge(age, locale) : "—"}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
