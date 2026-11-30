import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

/** Faceted brilliant cut. Draws with the current text color so themes recolor it. */
function DiamondMark({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d="M7 3.5h10L21 9l-9 11.5L3 9z" fill="currentColor" />
      <path
        d="M3 9h18M7 3.5 9.4 9 12 20.5 14.6 9 17 3.5M9.4 9h5.2"
        stroke="rgb(0 0 0 / 0.28)"
        strokeWidth="0.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo({
  compact = false,
  className,
  onClick,
}: {
  compact?: boolean;
  className?: string;
  onClick?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Link
      to="/"
      onClick={onClick}
      className={cn("group flex items-center gap-2.5", className)}
      aria-label={`${t("common.appName")} — ${t("nav.market")}`}
    >
      <span className="text-accent">
        <DiamondMark />
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="text-lg font-semibold tracking-tight text-fg">
            {t("common.appName")}
          </span>
          <span className="mt-1 text-[10px] uppercase tracking-[0.18em] text-muted">
            {t("common.tagline")}
          </span>
        </span>
      ) : null}
    </Link>
  );
}
