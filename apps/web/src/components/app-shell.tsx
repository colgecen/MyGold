import { useCallback, useEffect, useMemo, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CircleHelp, Languages, Palette, ShieldAlert, Wifi, WifiOff } from "lucide-react";
import { formatClock, getAsset, isAssetId } from "@mygold/shared";
import { Logo } from "@/components/logo";
import { ConnectionBanner } from "@/components/connection-banner";
import { ToastViewport } from "@/components/toast-viewport";
import { ShortcutsModal } from "@/components/shortcuts-modal";
import { Segmented } from "@/components/segmented";
import { NAV_ITEMS } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { useNow } from "@/hooks/use-now";
import { useAlarmWatcher } from "@/hooks/use-alarm-watcher";
import { useMarketStore } from "@/stores/market";
import { useSettingsStore } from "@/stores/settings";

export function AppShell() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const now = useNow(1000);
  const [helpOpen, setHelpOpen] = useState(false);
  useAlarmWatcher();

  const locale = useSettingsStore((state) => state.locale);
  const theme = useSettingsStore((state) => state.theme);
  const currency = useSettingsStore((state) => state.currency);
  const setCurrency = useSettingsStore((state) => state.setCurrency);
  const setLocale = useSettingsStore((state) => state.setLocale);
  const cycleTheme = useSettingsStore((state) => state.cycleTheme);

  const socket = useMarketStore((state) => state.socket);
  const mode = useMarketStore((state) => state.mode);
  const serverTime = useMarketStore((state) => state.serverTime);

  const isActive = useCallback(
    (path: string): boolean =>
      path === "/"
        ? location.pathname === "/" || location.pathname.startsWith("/asset/")
        : location.pathname.startsWith(path),
    [location.pathname],
  );

  const activeItem = useMemo(() => NAV_ITEMS.find((item) => isActive(item.path)), [isActive]);

  const assetTitle = useMemo(() => {
    const match = /^\/asset\/([A-Z_]+)$/.exec(location.pathname);
    if (!match?.[1] || !isAssetId(match[1])) return null;
    return getAsset(match[1]).name[locale];
  }, [location.pathname, locale]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const themeColor = theme === "white" ? "#f7f6f3" : theme === "black" ? "#08090a" : "#0b0710";
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.content = themeColor;
  }, [theme]);

  useEffect(() => {
    if (i18n.language !== locale) void i18n.changeLanguage(locale);
    document.documentElement.lang = locale;
  }, [locale, i18n]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [location.pathname]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target != null &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (event.altKey) {
        if (event.key.toLowerCase() === "t") {
          event.preventDefault();
          cycleTheme();
          return;
        }
        const index = Number(event.key);
        if (Number.isInteger(index) && index >= 1 && index <= NAV_ITEMS.length) {
          const item = NAV_ITEMS[index - 1];
          if (item) {
            event.preventDefault();
            navigate(item.path);
          }
        }
        return;
      }

      if (typing) return;
      if (event.key === "?") {
        event.preventDefault();
        setHelpOpen(true);
        return;
      }
      if (event.key === "/") {
        const input = document.querySelector<HTMLInputElement>("[data-search-input]");
        if (input) {
          event.preventDefault();
          input.focus();
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [navigate, cycleTheme]);

  const connected = socket === "open";
  const statusLabel = connected
    ? mode === "mock"
      ? t("market.modeDemo")
      : t("status.connectionLive")
    : socket === "connecting"
      ? t("status.connecting")
      : t("status.connectionDown");

  return (
    <div className="relative z-10 min-h-screen">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-accent focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:text-[rgb(var(--bg))]"
      >
        {t("common.skipToContent")}
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line/70 bg-bg/70 px-4 py-5 backdrop-blur-xl lg:flex">
        <Logo />
        <div className="mt-8 flex-1">
          <p className="label mb-3 px-2">{t("nav.main")}</p>
          <nav aria-label={t("nav.main")} className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.path);
              const Icon = item.icon;
              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition",
                    active
                      ? "border border-accent/30 bg-accent/12 text-fg"
                      : "border border-transparent text-muted hover:bg-raised/70 hover:text-fg",
                  )}
                >
                  <Icon
                    size={17}
                    aria-hidden="true"
                    className={active ? "text-accent" : "text-muted group-hover:text-fg"}
                  />
                  <span className="flex-1 text-left">{t(item.labelKey)}</span>
                  <kbd className="text-[10px] font-normal text-muted/70">{item.shortcut}</kbd>
                </button>
              );
            })}
          </nav>
        </div>
        <div className="space-y-3 rounded-xl border border-line/70 bg-surface/50 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted">{t("settings.theme")}</span>
            <span className="font-medium text-fg">
              {theme === "pink"
                ? t("settings.themePink")
                : theme === "black"
                  ? t("settings.themeBlack")
                  : t("settings.themeWhite")}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted">{t("common.serverTime")}</span>
            <span className="num font-medium text-fg">
              {formatClock(new Date(serverTime || now), locale)}
            </span>
          </div>
          <p className="text-[10px] leading-relaxed text-muted/80">{t("common.disclaimerShort")}</p>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-line/60 bg-bg/80 backdrop-blur-xl">
          <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center gap-3 px-4 lg:px-8">
            <div className="lg:hidden">
              <Logo compact />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-sm font-semibold tracking-tight text-fg lg:text-base">
                {assetTitle ?? (activeItem ? t(activeItem.labelKey) : t("common.appName"))}
              </h1>
              <p className="hidden truncate text-xs text-muted sm:block">
                {t("common.tagline")} · MyGold
              </p>
            </div>

            <div
              className={cn(
                "hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium sm:flex",
                connected
                  ? "border-positive/30 bg-positive/10 text-positive"
                  : socket === "connecting"
                    ? "border-info/30 bg-info/10 text-info"
                    : "border-danger/40 bg-danger/10 text-danger",
              )}
              role="status"
              aria-live="polite"
            >
              {connected ? (
                <Wifi size={12} aria-hidden="true" />
              ) : (
                <WifiOff size={12} aria-hidden="true" />
              )}
              {statusLabel}
            </div>

            <Segmented
              ariaLabel={t("settings.currency")}
              size="sm"
              value={currency}
              onChange={setCurrency}
              options={[
                { value: "TRY", label: "₺" },
                { value: "USD", label: "$" },
              ]}
              className="hidden sm:inline-flex"
            />

            <button
              type="button"
              onClick={cycleTheme}
              className="btn btn-ghost h-9 w-9 px-0"
              aria-label={t("settings.theme")}
              title={`${t("settings.theme")}: ${theme}`}
            >
              <Palette size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setLocale(locale === "tr" ? "en" : "tr")}
              className="btn btn-ghost h-9 px-2 text-xs font-semibold"
              aria-label={`${t("settings.language")}: ${locale === "tr" ? "Türkçe" : "English"}`}
              title={t("settings.language")}
            >
              <Languages size={16} aria-hidden="true" />
              <span className="hidden sm:inline">{locale === "tr" ? "TR" : "EN"}</span>
            </button>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="btn btn-ghost hidden h-9 w-9 px-0 sm:inline-flex"
              aria-label={t("shortcuts.title")}
            >
              <CircleHelp size={17} aria-hidden="true" />
            </button>
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-[1440px] px-4 pb-32 pt-5 lg:px-8 lg:pb-14">
          <ConnectionBanner className="mb-4" />
          <Outlet />
          <footer className="mt-10 border-t border-line/60 pt-6">
            <div className="flex flex-col gap-3 text-xs text-muted sm:flex-row sm:items-start">
              <ShieldAlert size={16} className="mt-0.5 shrink-0 text-gold" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-medium text-fg">{t("common.notInvestmentAdvice")}</p>
                <p className="max-w-4xl leading-relaxed">{t("common.disclaimer")}</p>
                <p className="num text-[11px] text-muted/70">
                  MyGold v0.1.0 ·{" "}
                  {mode === "mock" ? t("settings.demoMode") : t("settings.liveMode")} ·{" "}
                  {t("common.serverTime")}: {formatClock(new Date(serverTime || now), locale)}
                </p>
              </div>
            </div>
          </footer>
        </main>
      </div>

      <nav
        aria-label={t("nav.main")}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line/70 bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid max-w-2xl grid-cols-7">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.path);
            const Icon = item.icon;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => {
                  if (active) {
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  } else {
                    navigate(item.path);
                  }
                }}
                aria-current={active ? "page" : undefined}
                aria-label={t(item.labelKey)}
                className={cn(
                  "flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition",
                  active ? "text-accent" : "text-muted hover:text-fg",
                )}
              >
                <Icon size={19} aria-hidden="true" />
                <span className="max-w-full truncate px-0.5">{t(item.shortKey)}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <ToastViewport />
      <ShortcutsModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
