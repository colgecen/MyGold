import { Gem, Coins, Factory, Globe2 } from "lucide-react";
import type { AssetCategory } from "@mygold/shared";
import { cn } from "@/lib/utils";

const ICONS = {
  precious: Coins,
  industrial: Factory,
  reference: Globe2,
} as const;

export function AssetIcon({
  symbol,
  category,
  size = "md",
  className,
}: {
  symbol: string;
  category: AssetCategory;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const Icon = ICONS[category] ?? Gem;
  const dimensions =
    size === "sm" ? "h-7 w-7 text-[10px]" : size === "lg" ? "h-14 w-14" : "h-9 w-9";
  const iconSize = size === "sm" ? 12 : size === "lg" ? 24 : 16;
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center rounded-full border",
        dimensions,
        category === "precious"
          ? "border-gold/30 bg-gold/10 text-gold"
          : category === "industrial"
            ? "border-info/30 bg-info/10 text-info"
            : "border-line bg-raised text-muted",
        className,
      )}
      aria-hidden="true"
    >
      <Icon size={iconSize} />
      {size === "lg" ? (
        <span className="absolute -bottom-2 rounded bg-surface px-1 text-[10px] font-semibold tracking-wide text-muted">
          {symbol}
        </span>
      ) : null}
    </span>
  );
}
