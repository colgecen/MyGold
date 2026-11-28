import { Gem } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";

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
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-gold/40 bg-gradient-to-br from-gold/25 to-accent/15 text-gold shadow-[0_0_24px_-8px_rgb(var(--gold)/0.7)]">
        <Gem size={18} aria-hidden="true" />
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="bg-gradient-to-r from-gold via-accent-strong to-gold bg-clip-text text-lg font-bold tracking-tight text-transparent">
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
