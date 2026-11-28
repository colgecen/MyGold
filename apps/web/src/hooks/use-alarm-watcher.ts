import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { getAsset } from "@mygold/shared";
import { useMarketStore } from "@/stores/market";
import { useSettingsStore } from "@/stores/settings";
import { useToastStore } from "@/stores/toast";
import { priceOf } from "@/lib/quotes";

/**
 * Watches active price alarms on every market tick. Alarms only run while the
 * app is open; nothing is scheduled on the server.
 */
export function useAlarmWatcher(): void {
  const { t } = useTranslation();
  const locale = useSettingsStore((state) => state.locale);
  const tickCount = useMarketStore((state) => state.tickCount);
  const socket = useMarketStore((state) => state.socket);

  useEffect(() => {
    if (tickCount === 0 || socket !== "open") return;
    const { alarms, triggerAlarm } = useSettingsStore.getState();
    const { quotes } = useMarketStore.getState();
    const pushToast = useToastStore.getState().push;

    for (const alarm of alarms) {
      if (alarm.triggeredAt != null) continue;
      const quote = quotes[alarm.assetId];
      if (!quote) continue;
      const price = priceOf(quote, alarm.currency);
      if (price == null) continue;
      const reached = alarm.direction === "above" ? price >= alarm.target : price <= alarm.target;
      if (!reached) continue;

      triggerAlarm(alarm.id);
      const assetName = getAsset(alarm.assetId).name[locale];
      const formatted = new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US", {
        style: "currency",
        currency: alarm.currency,
        currencyDisplay: "narrowSymbol",
        maximumFractionDigits: 2,
      }).format(price);
      const message = t("alarms.reached", { asset: assetName, price: formatted });
      pushToast({ kind: "warning", title: t("toasts.alarmTriggered"), message });

      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        try {
          new Notification(`${t("common.appName")} — ${t("toasts.alarmTriggered")}`, {
            body: message,
            tag: alarm.id,
          });
        } catch {
          // Some browsers reject notifications outside secure contexts.
        }
      }
    }
  }, [tickCount, socket, locale, t]);
}
