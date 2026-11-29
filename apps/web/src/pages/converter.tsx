import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Calculator, Info } from "lucide-react";
import {
  KARAT_FACTORS,
  PROVIDERS,
  calculateConverter,
  formatCurrency,
  formatNumber,
  formatUnit,
  type Currency,
  type Karat,
  type Unit,
} from "@mygold/shared";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { Segmented } from "@/components/segmented";
import { EmptyState, NoConnectionState, SkeletonLine } from "@/components/states";
import { useMarketStore, effectiveStatus, quoteAgeMs } from "@/stores/market";
import { useSettingsStore } from "@/stores/settings";
import { useNow } from "@/hooks/use-now";
import { priceOf } from "@/lib/quotes";

const UNITS: Unit[] = ["g", "oz", "kg", "tola"];
const KARATS: Karat[] = [24, 22, 18, 14];
const PRESETS = [
  { label: "1 g", weight: 1, unit: "g" as Unit },
  { label: "5 g", weight: 5, unit: "g" as Unit },
  { label: "10 g", weight: 10, unit: "g" as Unit },
  { label: "1 oz", weight: 1, unit: "oz" as Unit },
  { label: "1 tola", weight: 1, unit: "tola" as Unit },
];

export function ConverterPage() {
  const { t } = useTranslation();
  const now = useNow(1000);
  const locale = useSettingsStore((state) => state.locale);
  const currency = useSettingsStore((state) => state.currency);
  const setCurrency = useSettingsStore((state) => state.setCurrency);
  const quotes = useMarketStore((state) => state.quotes);
  const socket = useMarketStore((state) => state.socket);

  const [metal, setMetal] = useState<"gold" | "silver">("gold");
  const [weight, setWeight] = useState(10);
  const [unit, setUnit] = useState<Unit>("g");
  const [karat, setKarat] = useState<Karat>(22);

  const assetId = metal === "gold" ? "GRAM_ALTIN" : "GUMUS";
  const quote = quotes[assetId];
  const status = effectiveStatus(quote, socket, now);
  const gramPrice = priceOf(quote, currency);
  const effectiveKarat: Karat = metal === "gold" ? karat : 24;

  const result = useMemo(() => {
    if (gramPrice == null || !Number.isFinite(weight) || weight <= 0) return null;
    return calculateConverter({
      weight,
      unit,
      karat: effectiveKarat,
      pricePerGram: gramPrice,
      currency: currency as Currency,
    });
  }, [gramPrice, weight, unit, effectiveKarat, currency]);

  const validWeight = Number.isFinite(weight) && weight > 0;

  return (
    <div>
      <PageHeader
        title={t("converter.title")}
        subtitle={t("converter.subtitle")}
        meta={
          <StatusBadge
            status={status}
            ageMs={quoteAgeMs(quote, now)}
            delaySeconds={quote?.delaySeconds}
          />
        }
        actions={
          <Segmented
            ariaLabel="Currency"
            value={currency}
            onChange={setCurrency}
            options={[
              { value: "TRY", label: "₺ TRY" },
              { value: "USD", label: "$ USD" },
            ]}
          />
        }
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,420px)_1fr]">
        <div className="card h-fit p-5">
          <SectionTitle>{t("converter.metal")}</SectionTitle>
          <Segmented
            ariaLabel={t("converter.metal")}
            value={metal}
            onChange={(value) => setMetal(value as "gold" | "silver")}
            options={[
              { value: "gold", label: t("converter.gold") },
              { value: "silver", label: t("converter.silver") },
            ]}
            className="mb-5 w-full"
          />

          <div className="space-y-4">
            <div>
              <label htmlFor="converter-weight" className="label mb-1.5 block">
                {t("converter.weight")}
              </label>
              <input
                id="converter-weight"
                type="number"
                inputMode="decimal"
                min={0}
                step={0.01}
                value={Number.isFinite(weight) ? weight : ""}
                onChange={(event) => setWeight(Number(event.target.value))}
                className="input num"
                aria-invalid={!validWeight}
                aria-describedby={!validWeight ? "converter-weight-error" : undefined}
              />
              {!validWeight ? (
                <p id="converter-weight-error" className="mt-1 text-[11px] text-danger">
                  {t("converter.invalid")}
                </p>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setWeight(preset.weight);
                      setUnit(preset.unit);
                    }}
                    className="chip hover:text-fg"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="converter-unit" className="label mb-1.5 block">
                  {t("converter.unit")}
                </label>
                <select
                  id="converter-unit"
                  className="select"
                  value={unit}
                  onChange={(event) => setUnit(event.target.value as Unit)}
                >
                  {UNITS.map((item) => (
                    <option key={item} value={item}>
                      {formatUnit(item, locale)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="converter-karat" className="label mb-1.5 block">
                  {t("converter.karat")}
                </label>
                <select
                  id="converter-karat"
                  className="select"
                  value={effectiveKarat}
                  disabled={metal === "silver"}
                  onChange={(event) => setKarat(Number(event.target.value) as Karat)}
                >
                  {KARATS.map((item) => (
                    <option key={item} value={item}>
                      {item}K · {formatNumber(KARAT_FACTORS[item] * 100, locale, 1)}%
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {metal === "silver" ? (
              <p className="text-[11px] text-muted">{t("converter.karatNote")}</p>
            ) : null}

            <div className="rounded-lg border border-line/70 bg-raised/40 p-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">{t("converter.unitPrice")}</span>
                <span className="num font-medium text-fg">
                  {formatCurrency(gramPrice, currency, locale, 2)} / g
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-3">
                <span className="text-muted">{t("common.source")}</span>
                <span className="text-fg">{quote ? PROVIDERS[quote.source].name : "—"}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          {gramPrice == null ? (
            <div className="card">
              {socket === "closed" ? (
                <NoConnectionState />
              ) : socket === "connecting" ? (
                <div className="space-y-3 p-5" aria-busy="true">
                  <SkeletonLine className="h-3 w-20" />
                  <SkeletonLine className="h-9 w-48" />
                  <SkeletonLine className="h-3 w-32" />
                </div>
              ) : (
                <EmptyState
                  title={t("converter.priceUnavailable")}
                  description={t("common.noDataHint")}
                  icon={<Calculator size={20} aria-hidden="true" />}
                />
              )}
            </div>
          ) : (
            <div className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-muted">
                    {t("converter.total")}
                  </p>
                  <p className="num mt-1 text-4xl font-bold tracking-tight text-fg">
                    {formatCurrency(result?.total ?? null, currency, locale, 2)}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {metal === "gold" ? t("converter.gold") : t("converter.silver")} ·{" "}
                    {effectiveKarat}K · {formatNumber(weight, locale, 2)} {formatUnit(unit, locale)}
                  </p>
                </div>
                <StatusBadge
                  status={status}
                  ageMs={quoteAgeMs(quote, now)}
                  delaySeconds={quote?.delaySeconds}
                />
              </div>

              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-line bg-raised/40 px-4 py-3">
                  <p className="text-[10px] uppercase tracking-wider text-muted">
                    {t("converter.pureGrams")}
                  </p>
                  <p className="num mt-1 text-lg font-semibold text-fg">
                    {formatNumber(result?.pureGrams ?? null, locale, 3)} g
                  </p>
                </div>
                <div className="rounded-xl border border-line bg-raised/40 px-4 py-3">
                  <p className="text-[10px] uppercase tracking-wider text-muted">
                    {t("converter.unitPrice")}
                  </p>
                  <p className="num mt-1 text-lg font-semibold text-fg">
                    {formatCurrency(gramPrice, currency, locale, 2)}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-2 rounded-lg border border-line/70 bg-bg/40 p-3 text-[11px] leading-relaxed text-muted">
                <Info size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <p>{t("converter.rateNote")}</p>
                  <p className="mt-1">
                    {t("converter.ounceHint")} · {t("converter.tolaHint")}
                  </p>
                </div>
              </div>

              <Link to={`/asset/${assetId}`} className="link mt-4 inline-block text-xs">
                {t("asset.chart")} →
              </Link>
            </div>
          )}

          <div className="card p-5">
            <SectionTitle
              action={<span className="text-[11px] text-muted">{t("converter.karatNote")}</span>}
            >
              {t("converter.karat")}
            </SectionTitle>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(Object.keys(KARAT_FACTORS) as unknown as Karat[]).map((item) => {
                const price24 = gramPrice;
                const value = price24 == null ? null : price24 * KARAT_FACTORS[item];
                return (
                  <div
                    key={String(item)}
                    className="rounded-lg border border-line/70 bg-raised/40 px-3 py-2"
                  >
                    <p className="text-[10px] uppercase tracking-wider text-muted">{item}K</p>
                    <p className="num mt-0.5 text-sm font-medium text-fg">
                      {formatCurrency(value, currency, locale, 2)}
                    </p>
                    <p className="text-[10px] text-muted">/ g</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
