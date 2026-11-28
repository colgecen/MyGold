import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Gem, Info, Loader2, Sparkles } from "lucide-react";
import {
  DIAMOND_CERTIFICATES,
  DIAMOND_CLARITIES,
  DIAMOND_COLORS,
  DIAMOND_CUTS,
  DIAMOND_ORIGINS,
  formatCurrency,
  formatNumber,
  type DiamondCertificate,
  type DiamondClarity,
  type DiamondColor,
  type DiamondCut,
  type DiamondInput,
  type DiamondOrigin,
} from "@mygold/shared";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { ErrorState } from "@/components/states";
import { useSettingsStore } from "@/stores/settings";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const CUT_LABELS: Record<DiamondCut, { tr: string; en: string }> = {
  Excellent: { tr: "Mükemmel", en: "Excellent" },
  "Very Good": { tr: "Çok iyi", en: "Very Good" },
  Good: { tr: "İyi", en: "Good" },
  Fair: { tr: "Orta", en: "Fair" },
  Poor: { tr: "Zayıf", en: "Poor" },
};

const DEFAULT_INPUT: DiamondInput = {
  carat: 1,
  color: "G",
  clarity: "VS1",
  cut: "Excellent",
  certificate: "GIA",
  origin: "natural",
};

export function DiamondPage() {
  const { t } = useTranslation();
  const locale = useSettingsStore((state) => state.locale);
  const [input, setInput] = useState<DiamondInput>(DEFAULT_INPUT);

  const referenceQuery = useQuery({
    queryKey: ["diamond-reference"],
    queryFn: ({ signal }) => api.diamondReference(signal),
    staleTime: 10 * 60_000,
  });

  const mutation = useMutation({
    mutationFn: (payload: DiamondInput) => api.estimateDiamond(payload),
  });
  const { mutate } = mutation;
  const initialEstimateDone = useRef(false);

  useEffect(() => {
    if (initialEstimateDone.current) return;
    initialEstimateDone.current = true;
    mutate(DEFAULT_INPUT);
  }, [mutate]);

  const estimate = mutation.data;
  const disabled = mutation.isPending || !Number.isFinite(input.carat) || input.carat <= 0;

  const update = <K extends keyof DiamondInput>(key: K, value: DiamondInput[K]) => {
    setInput((current) => ({ ...current, [key]: value }));
  };

  const priceRows = useMemo(
    () =>
      estimate
        ? [
            { key: "low", label: t("diamond.low"), value: estimate.totalUsd.low },
            { key: "mid", label: t("diamond.mid"), value: estimate.totalUsd.mid },
            { key: "high", label: t("diamond.high"), value: estimate.totalUsd.high },
          ]
        : [],
    [estimate, t],
  );

  if (referenceQuery.isError) {
    return (
      <div>
        <PageHeader title={t("diamond.title")} subtitle={t("diamond.subtitle")} />
        <div className="card">
          <ErrorState
            onRetry={() => void referenceQuery.refetch()}
            retrying={referenceQuery.isFetching}
          />
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("diamond.title")}
        subtitle={t("diamond.subtitle")}
        meta={<StatusBadge status="estimated" />}
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,380px)_1fr]">
        <form
          className="card h-fit p-5"
          onSubmit={(event) => {
            event.preventDefault();
            if (!disabled) mutation.mutate(input);
          }}
        >
          <SectionTitle>{t("diamond.carat")}</SectionTitle>
          <div className="space-y-4">
            <div>
              <label htmlFor="diamond-carat" className="label mb-1.5 block">
                {t("diamond.carat")}
              </label>
              <input
                id="diamond-carat"
                type="number"
                inputMode="decimal"
                min={0.01}
                max={100}
                step={0.01}
                value={input.carat}
                onChange={(event) => update("carat", Number(event.target.value))}
                className="input num"
                aria-describedby="diamond-carat-hint"
              />
              <p id="diamond-carat-hint" className="mt-1 text-[11px] text-muted">
                {t("diamond.caratHint")}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label={t("diamond.color")} htmlFor="diamond-color">
                <select
                  id="diamond-color"
                  className="select"
                  value={input.color}
                  onChange={(event) => update("color", event.target.value as DiamondColor)}
                >
                  {DIAMOND_COLORS.map((color) => (
                    <option key={color} value={color}>
                      {color}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("diamond.clarity")} htmlFor="diamond-clarity">
                <select
                  id="diamond-clarity"
                  className="select"
                  value={input.clarity}
                  onChange={(event) => update("clarity", event.target.value as DiamondClarity)}
                >
                  {DIAMOND_CLARITIES.map((clarity) => (
                    <option key={clarity} value={clarity}>
                      {clarity}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <Field label={t("diamond.cut")} htmlFor="diamond-cut">
              <select
                id="diamond-cut"
                className="select"
                value={input.cut}
                onChange={(event) => update("cut", event.target.value as DiamondCut)}
              >
                {DIAMOND_CUTS.map((cut) => (
                  <option key={cut} value={cut}>
                    {CUT_LABELS[cut][locale]}
                  </option>
                ))}
              </select>
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label={t("diamond.certificate")} htmlFor="diamond-certificate">
                <select
                  id="diamond-certificate"
                  className="select"
                  value={input.certificate}
                  onChange={(event) =>
                    update("certificate", event.target.value as DiamondCertificate)
                  }
                >
                  {DIAMOND_CERTIFICATES.map((certificate) => (
                    <option key={certificate} value={certificate}>
                      {certificate === "none" ? t("common.no") : certificate}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("diamond.origin")} htmlFor="diamond-origin">
                <select
                  id="diamond-origin"
                  className="select"
                  value={input.origin}
                  onChange={(event) => update("origin", event.target.value as DiamondOrigin)}
                >
                  {DIAMOND_ORIGINS.map((origin) => (
                    <option key={origin} value={origin}>
                      {origin === "natural" ? t("diamond.natural") : t("diamond.lab")}
                    </option>
                  ))}
                </select>
              </Field>
            </div>

            <button type="submit" className="btn btn-primary w-full" disabled={disabled}>
              {mutation.isPending ? (
                <Loader2 size={15} className="animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles size={15} aria-hidden="true" />
              )}
              {mutation.isPending ? t("diamond.estimating") : t("diamond.estimate")}
            </button>
          </div>

          {referenceQuery.data ? (
            <p className="mt-4 text-[11px] text-muted">
              {t("diamond.referenceVersion")}: {referenceQuery.data.version} ·{" "}
              {t("settings.effectiveDate")}: {referenceQuery.data.effectiveDate}
            </p>
          ) : null}
        </form>

        <div className="space-y-4">
          {mutation.isError ? (
            <div className="card">
              <ErrorState
                title={t("diamond.error")}
                description={mutation.error instanceof Error ? mutation.error.message : undefined}
                onRetry={() => mutation.mutate(input)}
                retrying={mutation.isPending}
              />
            </div>
          ) : !estimate ? (
            <div className="card flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-info/30 bg-info/10 text-info">
                {mutation.isPending ? (
                  <Loader2 size={20} className="animate-spin" aria-hidden="true" />
                ) : (
                  <Gem size={20} aria-hidden="true" />
                )}
              </div>
              <p className="text-sm font-semibold text-fg">{t("diamond.resultTitle")}</p>
              <p className="max-w-md text-sm text-muted">{t("diamond.rangeNote")}</p>
            </div>
          ) : (
            <>
              <div className="card p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <SectionTitle className="mb-0">{t("diamond.resultTitle")}</SectionTitle>
                  <StatusBadge status="estimated" />
                </div>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {priceRows.map((row) => (
                    <div
                      key={row.key}
                      className={cn(
                        "rounded-xl border px-4 py-3",
                        row.key === "mid"
                          ? "border-accent/40 bg-accent/8"
                          : "border-line bg-raised/40",
                      )}
                    >
                      <p className="text-[10px] uppercase tracking-wider text-muted">{row.label}</p>
                      <p className="num mt-1 text-lg font-bold text-fg">
                        {formatCurrency(row.value, "USD", locale, 0)}
                      </p>
                      <p className="num mt-0.5 text-[11px] text-muted">
                        {formatCurrency(
                          estimate.usdPerCarat[row.key as "low" | "mid" | "high"],
                          "USD",
                          locale,
                          0,
                        )}{" "}
                        / {t("common.perCarat")}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-4 rounded-xl border border-line bg-bg/40 p-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted">
                        {t("diamond.total")} · TRY
                      </p>
                      <p className="num mt-1 text-2xl font-bold text-fg">
                        {estimate.totalTry
                          ? `${formatCurrency(estimate.totalTry.low, "TRY", locale, 0)} – ${formatCurrency(estimate.totalTry.high, "TRY", locale, 0)}`
                          : "—"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase tracking-wider text-muted">
                        {t("diamond.usdTry")}
                      </p>
                      <p className="num text-sm text-fg">
                        {estimate.usdTry != null ? formatNumber(estimate.usdTry, locale, 4) : "—"}
                      </p>
                    </div>
                  </div>
                  {estimate.usdTry == null ? (
                    <p className="mt-2 text-xs text-warning">{t("diamond.noFx")}</p>
                  ) : null}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <Detail label={t("diamond.color")} value={input.color} />
                  <Detail label={t("diamond.clarity")} value={input.clarity} />
                  <Detail label={t("diamond.cut")} value={CUT_LABELS[input.cut][locale]} />
                  <Detail
                    label={t("diamond.origin")}
                    value={input.origin === "natural" ? t("diamond.natural") : t("diamond.lab")}
                  />
                </div>
              </div>

              <div className="card p-5">
                <div className="flex items-start gap-3">
                  <Info size={16} className="mt-0.5 shrink-0 text-info" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-fg">{t("diamond.methodology")}</p>
                    <p className="mt-1 text-sm leading-relaxed text-muted">
                      {estimate.methodology[locale]}
                    </p>
                    <p className="mt-3 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
                      {t("diamond.disclaimer")}
                    </p>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label mb-1.5 block">
        {label}
      </label>
      {children}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line/70 bg-raised/40 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-0.5 font-medium text-fg">{value}</p>
    </div>
  );
}
