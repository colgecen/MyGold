import {
  BellRing,
  Calculator,
  GitCompareArrows,
  Gem,
  LayoutGrid,
  SlidersHorizontal,
  Star,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  path: string;
  labelKey: string;
  shortKey: string;
  icon: LucideIcon;
  shortcut: number;
}

export const NAV_ITEMS: NavItem[] = [
  { path: "/", labelKey: "nav.market", shortKey: "nav.marketShort", icon: LayoutGrid, shortcut: 1 },
  {
    path: "/diamond",
    labelKey: "nav.diamond",
    shortKey: "nav.diamondShort",
    icon: Gem,
    shortcut: 2,
  },
  {
    path: "/converter",
    labelKey: "nav.converter",
    shortKey: "nav.converterShort",
    icon: Calculator,
    shortcut: 3,
  },
  {
    path: "/alarms",
    labelKey: "nav.alarms",
    shortKey: "nav.alarmsShort",
    icon: BellRing,
    shortcut: 4,
  },
  {
    path: "/watchlist",
    labelKey: "nav.watchlist",
    shortKey: "nav.watchlistShort",
    icon: Star,
    shortcut: 5,
  },
  {
    path: "/compare",
    labelKey: "nav.compare",
    shortKey: "nav.compareShort",
    icon: GitCompareArrows,
    shortcut: 6,
  },
  {
    path: "/settings",
    labelKey: "nav.settings",
    shortKey: "nav.settingsShort",
    icon: SlidersHorizontal,
    shortcut: 7,
  },
];
