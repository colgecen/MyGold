import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  CheckCircle2,
  ExternalLink,
  Gauge,
  KeyRound,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import {
  formatAge,
  formatDateTime,
  type AdminProviderView,
  type ProviderHealth,
  type ProviderId,
} from "@mygold/shared";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { Segmented } from "@/components/segmented";
import { Toggle } from "@/components/toggle";
import { ErrorState, SkeletonLine } from "@/components/states";
import { api, ApiError } from "@/lib/api";
import { useMarketStore } from "@/stores/market";
import { useSettingsStore } from "@/stores/settings";
import { useToastStore } from "@/stores/toast";
import { useNow } from "@/hooks/use-now";
import { cn } from "@/lib/utils";

const KEY_PROVIDERS: ProviderId[] = ["twelvedata", "goldapi", "metalsapi"];

const PROVIDER_LABEL: Record<ProviderId, string> = {
  twelvedata: "Twelve Data",
  goldapi: "GoldAPI",
  metalsapi: "Metals-API",
  tcmb: "TCMB",
  mock: "Mock (demo)",
};

function statusTone(status: ProviderHealth["status"]): string {
  if (status === "ok") return "badge-live";
  if (status === "degraded") return "badge-delayed";
  if (status === "down") return "badge-stale";
  return "badge-unavailable";
}

export function SettingsPage() {
  const { t } = useTranslation();
  const now = useNow(5000);
  const queryClient = useQueryClient();
  const locale = useSettingsStore((state) => state.locale);
  const theme = useSettingsStore((state) => state.theme);
  const currency = useSettingsStore((state) => state.currency);
  const setTheme = useSettingsStore((state) => state.setTheme);
  const setLocale = useSettingsStore((state) => state.setLocale);
  const setCurrency = useSettingsStore((state) => state.setCurrency);
  const storageEnabled = useSettingsStore((state) => state.localStorageEnabled);
  const setStorageEnabled = useSettingsStore((state) => state.setLocalStorageEnabled);
  const adminToken = useSettingsStore((state) => state.adminToken);
  const setAdminToken = useSettingsStore((state) => state.setAdminToken);
  const pushToast = useToastStore((state) => state.push);

  const socket = useMarketStore((state) => state.socket);
  const mode = useMarketStore((state) => state.mode);
  const publicProviders = useMarketStore((state) => state.providers);
  const applyProviders = useMarketStore((state) => state.applyProviders);

  const [tokenDraft, setTokenDraft] = useState(adminToken);

  const healthQuery = useQuery({
    queryKey: ["health"],
    queryFn: ({ signal }) => api.health(signal),
    refetchInterval: 10_000,
    retry: 1,
  });

  const adminQuery = useQuery({
    queryKey: ["admin-providers", adminToken],
    queryFn: ({ signal }) => api.adminProviders(adminToken || undefined, signal),
    retry: false,
    staleTime: 0,
  });

  const referenceQuery = useQuery({
    queryKey: ["diamond-reference"],
    queryFn: ({ signal }) => api.diamondReference(signal),
    staleTime: 10 * 60_000,
    retry: 1,
  });

  const adminError = adminQuery.error instanceof ApiError ? adminQuery.error : null;
  const canManageKeys = adminQuery.isSuccess;

  const providers: ProviderHealth[] = useMemo(() => {
    if (adminQuery.data?.providers?.length) {
      return adminQuery.data.providers;
    }
    if (publicProviders.length) return publicProviders;
    return (
      healthQuery.data?.providers.map((provider) => ({
        ...provider,
        errorCount: 0,
        keySource: "none",
        maskedKey: null,
        delaySeconds: 0,
      })) ?? []
    );
  }, [adminQuery.data, publicProviders, healthQuery.data]);

  useEffect(() => {
    if (adminQuery.data?.providers?.length) {
      applyProviders(adminQuery.data.providers);
    }
  }, [adminQuery.data, applyProviders]);

  const refreshProviders = async () => {
    try {
      const response = await api.refreshProviders(adminToken || undefined);
      queryClient.setQueryData(["admin-providers", adminToken], { providers: response.providers });
      applyProviders(response.providers);
      pushToast({ kind: "success", title: t("settings.refreshed") });
    } catch (error) {
      if (error instanceof ApiError) {
        pushToast({ kind: "error", title: t("common.errorTitle"), message: error.message });
      }
    }
    void queryClient.invalidateQueries({ queryKey: ["health"] });
  };

  const storageChange = (enabled: boolean) => {
    setStorageEnabled(enabled);
    pushToast({
      kind: enabled ? "success" : "info",
      title: enabled ? t("toasts.storageEnabled") : t("toasts.storageDisabled"),
    });
  };

  return (
    <div>
      <PageHeader
        title={t("settings.title")}
        subtitle={t("settings.subtitle")}
        actions={
          <button
            type="button"
            className="btn text-xs"
            onClick={() => void refreshProviders()}
            disabled={!canManageKeys}
          >
            <RefreshCw
              size={14}
              aria-hidden="true"
              className={adminQuery.isFetching ? "animate-spin" : undefined}
            />
            {t("settings.refreshNow")}
          </button>
        }
        meta={
          <span className={cn("badge", mode === "mock" ? "badge-demo" : "badge-live")}>
            {mode === "mock" ? t("settings.demoMode") : t("settings.liveMode")}
          </span>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <div className="space-y-4">
          <section className="card p-5" aria-labelledby="settings-appearance">
            <SectionTitle>
              <span id="settings-appearance" className="flex items-center gap-2">
                <SlidersHorizontal size={15} aria-hidden="true" className="text-accent" />
                {t("settings.appearance")}
              </span>
            </SectionTitle>
            <div className="space-y-4">
              <div>
                <p className="label mb-1.5">{t("settings.theme")}</p>
                <Segmented
                  ariaLabel={t("settings.theme")}
                  value={theme}
                  onChange={setTheme}
                  options={[
                    { value: "pink", label: t("settings.themePink") },
                    { value: "black", label: t("settings.themeBlack") },
                    { value: "white", label: t("settings.themeWhite") },
                  ]}
                />
              </div>
              <div>
                <p className="label mb-1.5">{t("settings.language")}</p>
                <Segmented
                  ariaLabel={t("settings.language")}
                  value={locale}
                  onChange={setLocale}
                  options={[
                    { value: "tr", label: t("settings.turkish") },
                    { value: "en", label: t("settings.english") },
                  ]}
                />
              </div>
              <div>
                <p className="label mb-1.5">{t("settings.currency")}</p>
                <Segmented
                  ariaLabel={t("settings.currency")}
                  value={currency}
                  onChange={setCurrency}
                  options={[
                    { value: "TRY", label: t("settings.tryCurrency") },
                    { value: "USD", label: t("settings.usdCurrency") },
                  ]}
                />
              </div>
            </div>
          </section>

          <section className="card p-5" aria-labelledby="settings-storage">
            <SectionTitle>
              <span id="settings-storage">{t("settings.storage")}</span>
            </SectionTitle>
            <Toggle
              id="storage-toggle"
              checked={storageEnabled}
              onChange={storageChange}
              label={t("settings.storageLabel")}
              description={t("settings.storageHint")}
            />
            <p
              className={cn(
                "mt-3 rounded-lg border px-3 py-2 text-[11px] leading-relaxed",
                storageEnabled
                  ? "border-positive/30 bg-positive/10 text-positive"
                  : "border-warning/30 bg-warning/10 text-warning",
              )}
            >
              {storageEnabled ? t("settings.storageOnWarning") : t("settings.storageOff")}
            </p>
          </section>

          <section className="card p-5" aria-labelledby="settings-admin">
            <SectionTitle>
              <span id="settings-admin" className="flex items-center gap-2">
                <ShieldCheck size={15} aria-hidden="true" className="text-accent" />
                {t("settings.adminToken")}
              </span>
            </SectionTitle>
            <p className="mb-3 text-xs leading-relaxed text-muted">
              {t("settings.adminTokenHint")}
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                className="input"
                value={tokenDraft}
                autoComplete="off"
                aria-label={t("settings.adminToken")}
                onChange={(event) => setTokenDraft(event.target.value)}
              />
              <button
                type="button"
                className="btn btn-primary shrink-0 text-xs"
                onClick={() => {
                  setAdminToken(tokenDraft.trim());
                  pushToast({ kind: "success", title: t("settings.tokenSaved") });
                  void adminQuery.refetch();
                }}
              >
                {t("settings.saveToken")}
              </button>
            </div>
            {adminToken ? (
              <button
                type="button"
                className="btn btn-ghost mt-2 px-0 text-xs text-danger"
                onClick={() => {
                  setAdminToken("");
                  setTokenDraft("");
                  pushToast({ kind: "info", title: t("settings.tokenCleared") });
                  void adminQuery.refetch();
                }}
              >
                {t("settings.clearToken")}
              </button>
            ) : null}
            {adminError ? (
              <p className="mt-3 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-[11px] leading-relaxed text-warning">
                {adminError.code === "admin_local_only" || adminError.status === 403
                  ? t("settings.keysLocalOnly")
                  : adminError.message}
              </p>
            ) : null}
          </section>

          <section className="card p-5" aria-labelledby="settings-reference">
            <SectionTitle>
              <span id="settings-reference">{t("settings.diamondReference")}</span>
            </SectionTitle>
            {referenceQuery.isLoading ? (
              <div className="space-y-2">
                <SkeletonLine className="w-32" />
                <SkeletonLine className="w-48" />
              </div>
            ) : referenceQuery.isError || !referenceQuery.data ? (
              <p className="text-xs text-muted">{t("common.noData")}</p>
            ) : (
              <dl className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">{t("settings.version")}</dt>
                  <dd className="num font-medium text-fg">{referenceQuery.data.version}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">{t("settings.effectiveDate")}</dt>
                  <dd className="num font-medium text-fg">{referenceQuery.data.effectiveDate}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">{t("settings.currency")}</dt>
                  <dd className="font-medium text-fg">{referenceQuery.data.currency}</dd>
                </div>
              </dl>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              {t("settings.referenceNote")}
            </p>
          </section>
        </div>

        <div className="space-y-4">
          <section className="card overflow-hidden" aria-labelledby="settings-data">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/70 px-4 py-3">
              <h3
                id="settings-data"
                className="flex items-center gap-2 text-sm font-semibold text-fg"
              >
                <Gauge size={15} aria-hidden="true" className="text-accent" />
                {t("settings.dataStatus")}
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                <span
                  className={cn(
                    "badge",
                    socket !== "open"
                      ? socket === "connecting"
                        ? "badge-delayed"
                        : "badge-stale"
                      : mode === "mock"
                        ? "badge-demo"
                        : "badge-live",
                  )}
                >
                  {socket === "open"
                    ? mode === "mock"
                      ? t("settings.demoMode")
                      : t("status.connectionLive")
                    : socket === "connecting"
                      ? t("status.connecting")
                      : t("status.connectionDown")}
                </span>
                <span>
                  {t("settings.mode")}:{" "}
                  {mode === "mock" ? t("settings.demoMode") : t("settings.liveMode")}
                </span>
              </div>
            </div>

            {healthQuery.isLoading ? (
              <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4">
                {Array.from({ length: 4 }).map((_, index) => (
                  <SkeletonLine key={index} className="h-10" />
                ))}
              </div>
            ) : healthQuery.isError ? (
              <ErrorState
                onRetry={() => void healthQuery.refetch()}
                retrying={healthQuery.isFetching}
              />
            ) : healthQuery.data ? (
              <dl className="grid grid-cols-2 divide-line/60 border-b border-line/60 sm:grid-cols-4 sm:divide-x">
                <Stat
                  label={t("settings.uptime")}
                  value={formatAge(healthQuery.data.uptimeMs, locale)}
                />
                <Stat
                  label={t("settings.lastPoll")}
                  value={
                    healthQuery.data.lastPollAt
                      ? formatAge(Math.max(0, now - healthQuery.data.lastPollAt), locale)
                      : "—"
                  }
                />
                <Stat label={t("settings.pollCount")} value={String(healthQuery.data.pollCount)} />
                <Stat
                  label={t("settings.providerStatus")}
                  value={healthQuery.data.status}
                  tone={
                    healthQuery.data.status === "ok"
                      ? "text-positive"
                      : healthQuery.data.status === "degraded"
                        ? "text-warning"
                        : "text-danger"
                  }
                />
              </dl>
            ) : null}

            {healthQuery.data?.lastPollError ? (
              <p className="border-b border-line/60 px-4 py-2 text-[11px] text-warning">
                {healthQuery.data.lastPollError}
              </p>
            ) : null}

            {providers.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-muted">
                {t("settings.noProviders")}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead>
                    <tr className="border-b border-line/70 text-left text-[10px] uppercase tracking-wider text-muted">
                      <th className="px-4 py-2 font-medium">{t("settings.provider")}</th>
                      <th className="px-3 py-2 font-medium">{t("settings.providerStatus")}</th>
                      <th className="px-3 py-2 text-right font-medium">{t("settings.latency")}</th>
                      <th className="px-3 py-2 text-right font-medium">{t("settings.delay")}</th>
                      <th className="px-3 py-2 font-medium">{t("settings.circuit")}</th>
                      <th className="px-4 py-2 font-medium">{t("common.source")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {providers.map((provider) => (
                      <tr key={provider.providerId} className="table-row">
                        <td className="px-4 py-2.5 font-medium text-fg">
                          {PROVIDER_LABEL[provider.providerId]}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={cn("badge", statusTone(provider.status))}>
                            {provider.status === "ok"
                              ? t("settings.providerOk")
                              : provider.status === "degraded"
                                ? t("settings.providerDegraded")
                                : provider.status === "down"
                                  ? t("settings.providerDown")
                                  : t("settings.providerDisabled")}
                          </span>
                        </td>
                        <td className="num px-3 py-2.5 text-right text-muted">
                          {provider.latencyMs != null
                            ? `${Math.round(provider.latencyMs)} ms`
                            : "—"}
                        </td>
                        <td className="num px-3 py-2.5 text-right text-muted">
                          {provider.delaySeconds > 0
                            ? `${provider.delaySeconds} ${t("common.secondsShort")}`
                            : "—"}
                        </td>
                        <td className="px-3 py-2.5 text-xs text-muted">
                          {provider.circuitState === "closed"
                            ? t("settings.circuitClosed")
                            : provider.circuitState === "open"
                              ? t("settings.circuitOpen")
                              : t("settings.circuitHalfOpen")}
                        </td>
                        <td className="px-4 py-2.5 text-xs">
                          <span
                            className={cn(provider.configured ? "text-positive" : "text-muted")}
                          >
                            {provider.keySource === "ui"
                              ? t("settings.keySourceUi")
                              : provider.keySource === "env"
                                ? t("settings.keySourceEnv")
                                : provider.configured
                                  ? t("settings.configured")
                                  : t("settings.notConfigured")}
                          </span>
                          {provider.maskedKey ? (
                            <span className="num ml-1 text-[10px] text-muted">
                              {provider.maskedKey}
                            </span>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card p-5" aria-labelledby="settings-keys">
            <SectionTitle
              action={
                <span className="text-[11px] text-muted">
                  {canManageKeys ? t("settings.keys") : t("settings.keysLocalOnly")}
                </span>
              }
            >
              <span id="settings-keys" className="flex items-center gap-2">
                <KeyRound size={15} aria-hidden="true" className="text-accent" />
                {t("settings.keys")}
              </span>
            </SectionTitle>
            <p className="mb-4 text-xs leading-relaxed text-muted">{t("settings.keysHint")}</p>

            {adminQuery.isLoading ? (
              <div className="space-y-3">
                <SkeletonLine className="h-10" />
                <SkeletonLine className="h-10" />
                <SkeletonLine className="h-10" />
              </div>
            ) : (
              <div className="space-y-3">
                {KEY_PROVIDERS.map((providerId) => (
                  <KeyRow
                    key={providerId}
                    providerId={providerId}
                    provider={
                      (adminQuery.data?.providers ?? []).find(
                        (item) => item.providerId === providerId,
                      ) ?? null
                    }
                    adminToken={adminToken || undefined}
                    canManage={canManageKeys}
                    onChanged={(next) => {
                      if (!next) return;
                      queryClient.setQueryData<{ providers: AdminProviderView[] }>(
                        ["admin-providers", adminToken],
                        (current) => ({
                          providers: (current?.providers ?? adminQuery.data?.providers ?? []).map(
                            (item) => (item.providerId === next.providerId ? next : item),
                          ),
                        }),
                      );
                      applyProviders(
                        (adminQuery.data?.providers ?? []).map((item) =>
                          item.providerId === next.providerId ? next : item,
                        ),
                      );
                      void queryClient.invalidateQueries({ queryKey: ["health"] });
                    }}
                  />
                ))}
              </div>
            )}
          </section>

          <section className="card p-5" aria-labelledby="settings-limits">
            <SectionTitle>
              <span id="settings-limits" className="flex items-center gap-2">
                <TriangleAlert size={15} aria-hidden="true" className="text-warning" />
                {t("settings.limitations")}
              </span>
            </SectionTitle>
            <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-muted">
              <li>{t("settings.limitation1")}</li>
              <li>{t("settings.limitation2")}</li>
              <li>{t("settings.limitation3")}</li>
              <li>{t("settings.limitation4")}</li>
            </ul>
            <p className="mt-4 border-t border-line/60 pt-3 text-xs leading-relaxed text-muted">
              {t("settings.aboutBody")}
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-muted/80">
              {t("common.disclaimer")}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="px-4 py-3">
      <dt className="text-[10px] uppercase tracking-wider text-muted">{label}</dt>
      <dd className={cn("num mt-0.5 text-sm font-semibold text-fg", tone)}>{value}</dd>
    </div>
  );
}

function KeyRow({
  providerId,
  provider,
  adminToken,
  canManage,
  onChanged,
}: {
  providerId: ProviderId;
  provider: AdminProviderView | null;
  adminToken?: string;
  canManage: boolean;
  onChanged: (next: AdminProviderView | null) => void;
}) {
  const { t } = useTranslation();
  const locale = useSettingsStore((state) => state.locale);
  const pushToast = useToastStore((state) => state.push);
  const [draft, setDraft] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState<"save" | "test" | "delete" | null>(null);
  const [lastTest, setLastTest] = useState<{ ok: boolean; message: string } | null>(null);

  const configured = provider?.configured ?? false;

  const run = async (action: "save" | "test" | "delete") => {
    setBusy(action);
    try {
      if (action === "save") {
        const key = draft.trim();
        if (key.length < 8) {
          pushToast({
            kind: "error",
            title: t("settings.testFail"),
            message: t("settings.apiKeyPlaceholder"),
          });
          return;
        }
        const response = await api.saveProviderKey(providerId, key, remember, adminToken);
        onChanged(response.provider);
        setDraft("");
        pushToast({ kind: "success", title: t("settings.keySaved") });
      } else if (action === "test") {
        const response = await api.testProvider(providerId, draft.trim() || undefined, adminToken);
        setLastTest({ ok: response.ok, message: response.message });
        onChanged(response.provider);
        pushToast({
          kind: response.ok ? "success" : "error",
          title: response.ok ? t("settings.testOk") : t("settings.testFail"),
          message: response.message,
        });
      } else {
        const response = await api.deleteProviderKey(providerId, adminToken);
        onChanged(response.provider);
        pushToast({ kind: "info", title: t("settings.keyRemoved") });
      }
    } catch (error) {
      const message = error instanceof ApiError ? error.message : t("common.errorTitle");
      pushToast({ kind: "error", title: t("common.errorTitle"), message });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-xl border border-line/70 bg-bg/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-fg">{PROVIDER_LABEL[providerId]}</span>
          {configured ? (
            <span className="badge badge-live">
              <CheckCircle2 size={10} aria-hidden="true" />
              {provider?.keySource === "ui"
                ? t("settings.keySourceUi")
                : t("settings.keySourceEnv")}
            </span>
          ) : (
            <span className="badge badge-unavailable">{t("settings.notConfigured")}</span>
          )}
          {provider?.maskedKey ? (
            <span className="num text-[11px] text-muted">{provider.maskedKey}</span>
          ) : null}
        </div>
        <div className="flex items-center gap-3 text-[10px] text-muted">
          {provider?.latencyMs != null ? (
            <span className="num">{Math.round(provider.latencyMs)} ms</span>
          ) : null}
          {provider?.lastSuccessAt ? (
            <span>{formatDateTime(provider.lastSuccessAt, locale)}</span>
          ) : null}
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <input
          type="password"
          className="input min-w-[180px] flex-1"
          placeholder={t("settings.apiKeyPlaceholder")}
          aria-label={`${PROVIDER_LABEL[providerId]} — ${t("settings.apiKeyPlaceholder")}`}
          value={draft}
          autoComplete="off"
          disabled={!canManage || busy != null}
          onChange={(event) => setDraft(event.target.value)}
        />
        <button
          type="button"
          className="btn btn-primary text-xs"
          disabled={!canManage || busy != null || draft.trim().length < 8}
          onClick={() => void run("save")}
        >
          {busy === "save" ? t("common.saving") : t("common.save")}
        </button>
        <button
          type="button"
          className="btn text-xs"
          disabled={!canManage || busy != null || (!draft.trim() && !configured)}
          onClick={() => void run("test")}
        >
          {busy === "test" ? t("common.testing") : t("settings.testKey")}
        </button>
        {configured ? (
          <button
            type="button"
            className="btn btn-danger text-xs"
            disabled={!canManage || busy != null}
            onClick={() => void run("delete")}
            aria-label={`${t("settings.deleteKey")} — ${PROVIDER_LABEL[providerId]}`}
          >
            <Trash2 size={13} aria-hidden="true" />
            {t("settings.deleteKey")}
          </button>
        ) : null}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2 text-[11px] text-muted">
          <input
            type="checkbox"
            className="h-3.5 w-3.5 accent-[rgb(var(--accent))]"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
            disabled={!canManage}
          />
          {remember ? t("settings.remember") : t("settings.sessionOnly")}
        </label>
        {provider?.signupUrl ? (
          <a
            href={provider.signupUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="link inline-flex items-center gap-1 text-[11px]"
          >
            {new URL(provider.signupUrl).hostname}
            <ExternalLink size={10} aria-hidden="true" />
          </a>
        ) : null}
      </div>

      {lastTest ? (
        <p
          className={cn("mt-2 text-[11px]", lastTest.ok ? "text-positive" : "text-danger")}
          role="status"
        >
          {lastTest.message}
        </p>
      ) : null}
    </div>
  );
}
