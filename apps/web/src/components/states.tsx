import { AlertTriangle, Inbox, RefreshCw, WifiOff } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function SkeletonLine({ className }: { className?: string }) {
  return <div className={cn("skeleton h-3", className)} aria-hidden="true" />;
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-4" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4">
          <div className="skeleton h-9 w-9 rounded-full" />
          <SkeletonLine className="h-4 w-32" />
          <div className="ml-auto flex gap-6">
            <SkeletonLine className="h-4 w-24" />
            <SkeletonLine className="h-4 w-16" />
            <SkeletonLine className="h-8 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("card p-5", className)} aria-hidden="true">
      <SkeletonLine className="mb-4 h-3 w-24" />
      <SkeletonLine className="mb-3 h-8 w-40" />
      <SkeletonLine className="h-3 w-20" />
    </div>
  );
}

/** Route-level fallback while a lazily loaded screen chunk downloads. */
export function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <SkeletonLine className="h-7 w-48" />
      <SkeletonLine className="h-3 w-72" />
      <CardSkeleton />
      <CardSkeleton />
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-raised text-muted">
        {icon ?? <Inbox aria-hidden="true" size={20} />}
      </div>
      <div>
        <p className="text-sm font-semibold text-fg">{title}</p>
        {description ? (
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({
  title,
  description,
  onRetry,
  retrying,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-danger/40 bg-danger/10 text-danger">
        <AlertTriangle aria-hidden="true" size={20} />
      </div>
      <div>
        <p className="text-sm font-semibold text-fg">{title ?? t("common.errorTitle")}</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted">
          {description ?? t("common.errorBody")}
        </p>
      </div>
      {onRetry ? (
        <button type="button" className="btn" onClick={onRetry} disabled={retrying}>
          <RefreshCw
            size={15}
            aria-hidden="true"
            className={retrying ? "animate-spin" : undefined}
          />
          {t("common.retry")}
        </button>
      ) : null}
    </div>
  );
}

export function NoConnectionState({ onRetry }: { onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-danger/40 bg-danger/10 text-danger">
        <WifiOff aria-hidden="true" size={20} />
      </div>
      <p className="text-sm font-semibold tracking-wide text-danger">{t("status.noConnection")}</p>
      <p className="max-w-md text-sm text-muted">{t("status.noConnectionHint")}</p>
      {onRetry ? (
        <button type="button" className="btn" onClick={onRetry}>
          <RefreshCw size={15} aria-hidden="true" />
          {t("common.retry")}
        </button>
      ) : null}
    </div>
  );
}
