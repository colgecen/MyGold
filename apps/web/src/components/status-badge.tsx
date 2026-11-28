import { useTranslation } from "react-i18next";
import type { DataStatus } from "@mygold/shared";
import { cn } from "@/lib/utils";

export type DisplayStatus = DataStatus | "no_connection";

const STYLE: Record<DisplayStatus, string> = {
  live: "badge-live",
  delayed: "badge-delayed",
  stale: "badge-stale",
  demo: "badge-demo",
  estimated: "badge-estimated",
  unavailable: "badge-unavailable",
  no_connection: "badge-stale",
};

const LABEL_KEY: Record<DisplayStatus, string> = {
  live: "status.live",
  delayed: "status.delayed",
  stale: "status.stale",
  demo: "status.demo",
  estimated: "status.estimated",
  unavailable: "status.unavailable",
  no_connection: "status.noConnection",
};

const HINT_KEY: Record<DisplayStatus, string> = {
  live: "status.connectionLive",
  delayed: "status.delayed",
  stale: "status.staleHint",
  demo: "status.demoHint",
  estimated: "status.estimatedHint",
  unavailable: "status.unavailableHint",
  no_connection: "status.noConnectionHint",
};

const DOT: Record<DisplayStatus, string> = {
  live: "bg-positive live-dot",
  delayed: "bg-warning",
  stale: "bg-danger",
  demo: "bg-accent",
  estimated: "bg-info",
  unavailable: "bg-muted",
  no_connection: "bg-danger",
};

interface StatusBadgeProps {
  status: DisplayStatus;
  ageMs?: number;
  delaySeconds?: number;
  className?: string;
  showDot?: boolean;
}

export function StatusBadge({
  status,
  ageMs = 0,
  delaySeconds = 0,
  className,
  showDot = true,
}: StatusBadgeProps) {
  const { t, i18n } = useTranslation();
  const minutes = Math.max(delaySeconds / 60, Number.isFinite(ageMs) ? ageMs / 60_000 : 0, 0);
  const label =
    status === "delayed" && minutes >= 1
      ? `${t("status.delayed")} (${Math.floor(minutes)} ${t("status.delaySuffix")})`
      : t(LABEL_KEY[status]);
  return (
    <span
      className={cn("badge whitespace-nowrap", STYLE[status], className)}
      title={t(HINT_KEY[status])}
      aria-label={`${label} — ${t(HINT_KEY[status])}`}
      lang={i18n.language}
    >
      {showDot ? (
        <span aria-hidden="true" className={cn("h-1.5 w-1.5 rounded-full", DOT[status])} />
      ) : null}
      {label}
    </span>
  );
}
