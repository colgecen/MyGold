import { useTranslation } from "react-i18next";
import { RefreshCw, WifiOff } from "lucide-react";
import { useMarketStore } from "@/stores/market";
import { marketSocket } from "@/lib/market-feed";
import { cn } from "@/lib/utils";

export function ConnectionBanner({ className }: { className?: string }) {
  const { t } = useTranslation();
  const socket = useMarketStore((state) => state.socket);
  const connection = useMarketStore((state) => state.connection);
  const hasData = useMarketStore((state) => Object.keys(state.quotes).length > 0);

  if (socket === "open" && connection !== "no_connection") return null;

  if (socket === "connecting") {
    return (
      <div
        role="status"
        className={cn(
          "flex items-center gap-2 rounded-lg border border-info/30 bg-info/10 px-3 py-2 text-xs text-info",
          className,
        )}
      >
        <RefreshCw size={14} className="animate-spin" aria-hidden="true" />
        {t("status.connecting")}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-wrap items-center gap-2 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs text-danger",
        className,
      )}
    >
      <WifiOff size={14} aria-hidden="true" />
      <span className="font-semibold tracking-wide">{t("status.noConnection")}</span>
      <span className="text-danger/80">{t("status.noConnectionHint")}</span>
      {hasData ? (
        <span className="rounded bg-danger/20 px-1.5 py-0.5 font-semibold">
          {t("status.stale")}
        </span>
      ) : null}
      <button
        type="button"
        onClick={() => marketSocket.reconnect()}
        className="btn ml-auto border-danger/40 bg-transparent px-2 py-1 text-[11px] text-danger hover:bg-danger/20"
      >
        <RefreshCw size={12} aria-hidden="true" />
        {t("common.retry")}
      </button>
    </div>
  );
}
