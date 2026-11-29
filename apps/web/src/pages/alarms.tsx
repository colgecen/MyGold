import { useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { BellRing, BellPlus, Info, Trash2 } from "lucide-react";
import {
  ASSET_DEFINITIONS,
  formatCurrency,
  formatDateTime,
  getAsset,
  isAssetId,
  type AssetId,
} from "@mygold/shared";
import { PageHeader, SectionTitle } from "@/components/page-header";
import { AssetIcon } from "@/components/asset-icon";
import { ChangeIndicator } from "@/components/change-indicator";
import { StatusBadge } from "@/components/status-badge";
import { EmptyState } from "@/components/states";
import { useMarketStore, effectiveStatus, quoteAgeMs } from "@/stores/market";
import { useSettingsStore, type AlarmDirection, type PriceAlarm } from "@/stores/settings";
import { useToastStore } from "@/stores/toast";
import { useNow } from "@/hooks/use-now";
import { changeOf, decimalsOf, priceOf } from "@/lib/quotes";
import { cn } from "@/lib/utils";

export function AlarmsPage() {
  const { t } = useTranslation();
  const now = useNow(1000);
  const [searchParams] = useSearchParams();
  const initialAsset = searchParams.get("asset");
  const locale = useSettingsStore((state) => state.locale);
  const currency = useSettingsStore((state) => state.currency);
  const alarms = useSettingsStore((state) => state.alarms);
  const addAlarm = useSettingsStore((state) => state.addAlarm);
  const removeAlarm = useSettingsStore((state) => state.removeAlarm);
  const localStorageEnabled = useSettingsStore((state) => state.localStorageEnabled);
  const quotes = useMarketStore((state) => state.quotes);
  const socket = useMarketStore((state) => state.socket);
  const pushToast = useToastStore((state) => state.push);

  const [assetId, setAssetId] = useState<AssetId>(
    initialAsset && isAssetId(initialAsset) ? initialAsset : "GRAM_ALTIN",
  );
  const [direction, setDirection] = useState<AlarmDirection>("above");
  const [target, setTarget] = useState<string>("");
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(
    typeof Notification === "undefined" ? "unsupported" : Notification.permission,
  );
  const [formError, setFormError] = useState<string | null>(null);

  const selectedQuote = quotes[assetId];
  const currentPrice = priceOf(selectedQuote, currency);
  const selectedAsset = getAsset(assetId);

  const sortedAlarms = useMemo(
    () =>
      [...alarms].sort((a, b) => {
        const aActive = a.triggeredAt == null ? 0 : 1;
        const bActive = b.triggeredAt == null ? 0 : 1;
        if (aActive !== bActive) return aActive - bActive;
        return b.createdAt - a.createdAt;
      }),
    [alarms],
  );

  const activeCount = alarms.filter((alarm) => alarm.triggeredAt == null).length;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = Number(target.replace(",", "."));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setFormError(t("alarms.invalidTarget"));
      return;
    }
    setFormError(null);
    addAlarm({ assetId, direction, target: parsed, currency });
    pushToast({ kind: "success", title: t("toasts.alarmCreated") });
    setTarget("");
  };

  const requestPermission = async () => {
    if (typeof Notification === "undefined") return;
    const result = await Notification.requestPermission();
    setPermission(result);
    pushToast({
      kind: result === "granted" ? "success" : "info",
      title: result === "granted" ? t("alarms.permissionGranted") : t("alarms.permissionDenied"),
    });
  };

  return (
    <div>
      <PageHeader
        title={t("alarms.title")}
        subtitle={t("alarms.subtitle")}
        meta={
          <span className="chip">
            <BellRing size={12} aria-hidden="true" />
            {t("alarms.activeCount", { count: activeCount })}
          </span>
        }
        actions={
          permission !== "granted" && permission !== "unsupported" ? (
            <button type="button" className="btn text-xs" onClick={() => void requestPermission()}>
              <BellPlus size={14} aria-hidden="true" />
              {t("alarms.enableNotifications")}
            </button>
          ) : permission === "granted" ? (
            <span className="badge badge-live">{t("alarms.permissionGranted")}</span>
          ) : null
        }
      />

      <div className="mb-4 flex items-start gap-2 rounded-xl border border-info/30 bg-info/8 px-3.5 py-2.5 text-xs leading-relaxed text-muted">
        <Info size={14} className="mt-0.5 shrink-0 text-info" aria-hidden="true" />
        <div>
          <p>{t("alarms.note")}</p>
          {!localStorageEnabled ? (
            <p className="mt-1 text-warning">{t("alarms.storageOff")}</p>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,380px)_1fr]">
        <form className="card h-fit p-5" onSubmit={submit}>
          <SectionTitle>{t("alarms.create")}</SectionTitle>
          <div className="space-y-4">
            <div>
              <label htmlFor="alarm-asset" className="label mb-1.5 block">
                {t("alarms.asset")}
              </label>
              <select
                id="alarm-asset"
                className="select"
                value={assetId}
                onChange={(event) => setAssetId(event.target.value as AssetId)}
              >
                {ASSET_DEFINITIONS.map((asset) => (
                  <option key={asset.id} value={asset.id}>
                    {asset.name[locale]} ({asset.symbol})
                  </option>
                ))}
              </select>
              <div className="mt-2 flex items-center gap-2 text-xs text-muted">
                <AssetIcon
                  symbol={selectedAsset.symbol}
                  category={selectedAsset.category}
                  size="sm"
                />
                <span className="num font-medium text-fg">
                  {formatCurrency(currentPrice, currency, locale, decimalsOf(selectedAsset))}
                </span>
                <ChangeIndicator
                  pct={changeOf(selectedQuote, currency)}
                  locale={locale}
                  size="sm"
                />
                <StatusBadge
                  status={effectiveStatus(selectedQuote, socket, now)}
                  ageMs={quoteAgeMs(selectedQuote, now)}
                  delaySeconds={selectedQuote?.delaySeconds}
                  showDot={false}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="alarm-direction" className="label mb-1.5 block">
                  {t("alarms.direction")}
                </label>
                <select
                  id="alarm-direction"
                  className="select"
                  value={direction}
                  onChange={(event) => setDirection(event.target.value as AlarmDirection)}
                >
                  <option value="above">{t("alarms.above")}</option>
                  <option value="below">{t("alarms.below")}</option>
                </select>
              </div>
              <div>
                <label htmlFor="alarm-target" className="label mb-1.5 block">
                  {t("alarms.target")}
                </label>
                <input
                  id="alarm-target"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={target}
                  onChange={(event) => setTarget(event.target.value)}
                  className="input num"
                  placeholder={currentPrice != null ? String(currentPrice.toFixed(2)) : "0.00"}
                  aria-invalid={Boolean(formError)}
                  aria-describedby={formError ? "alarm-error" : undefined}
                />
              </div>
            </div>
            {formError ? (
              <p id="alarm-error" className="text-xs text-danger" role="alert">
                {formError}
              </p>
            ) : null}
            <p className="text-[11px] text-muted">
              {t("alarms.currency")}: {currency}
            </p>

            <button type="submit" className="btn btn-primary w-full" disabled={socket !== "open"}>
              <BellPlus size={15} aria-hidden="true" />
              {t("alarms.create")}
            </button>
            {socket !== "open" ? (
              <p className="text-center text-[11px] text-danger">{t("status.noConnectionHint")}</p>
            ) : null}
          </div>
        </form>

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line/70 px-4 py-3">
            <h2 className="text-sm font-semibold text-fg">{t("alarms.listTitle")}</h2>
            <span className="text-[11px] text-muted">{alarms.length}</span>
          </div>
          {sortedAlarms.length === 0 ? (
            <EmptyState
              title={t("alarms.empty")}
              description={t("alarms.emptyHint")}
              icon={<BellRing size={20} aria-hidden="true" />}
            />
          ) : (
            <ul className="divide-y divide-line/60">
              {sortedAlarms.map((alarm) => (
                <AlarmRow
                  key={alarm.id}
                  alarm={alarm}
                  onDelete={() => {
                    removeAlarm(alarm.id);
                    pushToast({ kind: "info", title: t("toasts.alarmDeleted") });
                  }}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function AlarmRow({ alarm, onDelete }: { alarm: PriceAlarm; onDelete: () => void }) {
  const { t } = useTranslation();
  const locale = useSettingsStore((state) => state.locale);
  const quote = useMarketStore((state) => state.quotes[alarm.assetId]);
  const socket = useMarketStore((state) => state.socket);
  const asset = getAsset(alarm.assetId);
  const price = priceOf(quote, alarm.currency);
  const triggered = alarm.triggeredAt != null;
  const distance = price != null && price !== 0 ? ((alarm.target - price) / price) * 100 : null;

  return (
    <li className={cn("flex flex-wrap items-center gap-3 px-4 py-3", triggered && "opacity-70")}>
      <AssetIcon symbol={asset.symbol} category={asset.category} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium text-fg">{asset.name[locale]}</p>
          <span className={cn("badge", triggered ? "badge-stale" : "badge-live")}>
            {triggered ? t("alarms.triggered") : t("alarms.active")}
          </span>
        </div>
        <p className="num mt-0.5 text-[11px] text-muted">
          {alarm.direction === "above" ? "▲ ≥" : "▼ ≤"}{" "}
          {formatCurrency(alarm.target, alarm.currency, locale, asset.id === "USD_TRY" ? 4 : 2)}
          {price != null ? (
            <>
              {" · "}
              {t("market.tablePrice")}: {formatCurrency(price, alarm.currency, locale, 2)}
            </>
          ) : null}
          {distance != null && !triggered ? (
            <>
              {" · "}
              {distance > 0 ? "+" : ""}
              {distance.toFixed(1)}%
            </>
          ) : null}
        </p>
        {triggered ? (
          <p className="text-[10px] text-muted">
            {t("alarms.triggeredAt")}: {formatDateTime(alarm.triggeredAt, locale)}
          </p>
        ) : null}
      </div>
      <StatusBadge
        status={effectiveStatus(quote, socket, Date.now())}
        showDot={false}
        className="hidden sm:inline-flex"
      />
      <button
        type="button"
        onClick={onDelete}
        className="rounded-md p-1.5 text-muted transition hover:bg-danger/10 hover:text-danger"
        aria-label={t("alarms.deleteAlarm")}
      >
        <Trash2 size={15} aria-hidden="true" />
      </button>
    </li>
  );
}
