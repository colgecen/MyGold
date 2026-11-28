import { create } from "zustand";
import type { AssetId, Currency, Locale, ThemeName } from "@mygold/shared";

export type AlarmDirection = "above" | "below";

export interface PriceAlarm {
  id: string;
  assetId: AssetId;
  direction: AlarmDirection;
  target: number;
  currency: Currency;
  createdAt: number;
  triggeredAt: number | null;
}

interface PersistedSettings {
  version: 1;
  theme: ThemeName;
  locale: Locale;
  currency: Currency;
  localStorageEnabled: boolean;
  watchlist: AssetId[];
  alarms: PriceAlarm[];
}

const STORAGE_KEY = "mygold.settings.v1";

const DEFAULT_WATCHLIST: AssetId[] = ["GRAM_ALTIN", "ONS_ALTIN", "GUMUS", "USD_TRY"];

interface SettingsState {
  theme: ThemeName;
  locale: Locale;
  currency: Currency;
  localStorageEnabled: boolean;
  watchlist: AssetId[];
  alarms: PriceAlarm[];
  adminToken: string;
  setTheme: (theme: ThemeName) => void;
  cycleTheme: () => void;
  setLocale: (locale: Locale) => void;
  setCurrency: (currency: Currency) => void;
  setLocalStorageEnabled: (enabled: boolean) => void;
  toggleWatch: (assetId: AssetId) => boolean;
  addToWatchlist: (assetId: AssetId) => void;
  removeFromWatchlist: (assetId: AssetId) => void;
  reorderWatchlist: (assetIds: AssetId[]) => void;
  addAlarm: (alarm: Omit<PriceAlarm, "id" | "createdAt" | "triggeredAt">) => PriceAlarm;
  removeAlarm: (id: string) => void;
  triggerAlarm: (id: string) => void;
  clearTriggeredAlarms: () => void;
  setAdminToken: (token: string) => void;
}

function readPersisted(): Partial<PersistedSettings> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedSettings>;
    if (parsed.version !== 1) return null;
    if (parsed.localStorageEnabled !== true) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writePersisted(state: SettingsState): void {
  if (typeof window === "undefined") return;
  if (!state.localStorageEnabled) {
    window.localStorage.removeItem(STORAGE_KEY);
    return;
  }
  const payload: PersistedSettings = {
    version: 1,
    theme: state.theme,
    locale: state.locale,
    currency: state.currency,
    localStorageEnabled: true,
    watchlist: state.watchlist,
    alarms: state.alarms.slice(-50),
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Storage can be unavailable in private mode; the app keeps working in memory.
  }
}

const persisted = readPersisted();
const initialLocale: Locale = persisted?.locale ?? "tr";

export const useSettingsStore = create<SettingsState>((set, get) => {
  const persist = () => writePersisted(get());

  return {
    theme: persisted?.theme ?? "pink",
    locale: initialLocale,
    currency: persisted?.currency ?? "TRY",
    localStorageEnabled: persisted?.localStorageEnabled ?? false,
    watchlist: persisted?.watchlist?.length ? persisted.watchlist : DEFAULT_WATCHLIST,
    alarms: persisted?.alarms ?? [],
    adminToken: "",

    setTheme: (theme) => {
      set({ theme });
      persist();
    },
    cycleTheme: () => {
      const order: ThemeName[] = ["pink", "black", "white"];
      const index = order.indexOf(get().theme);
      set({ theme: order[(index + 1) % order.length] ?? "pink" });
      persist();
    },
    setLocale: (locale) => {
      set({ locale });
      persist();
    },
    setCurrency: (currency) => {
      set({ currency });
      persist();
    },
    setLocalStorageEnabled: (enabled) => {
      set({ localStorageEnabled: enabled });
      persist();
      if (!enabled && typeof window !== "undefined") {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    },
    toggleWatch: (assetId) => {
      const exists = get().watchlist.includes(assetId);
      set({
        watchlist: exists
          ? get().watchlist.filter((id) => id !== assetId)
          : [...get().watchlist, assetId],
      });
      persist();
      return !exists;
    },
    addToWatchlist: (assetId) => {
      if (get().watchlist.includes(assetId)) return;
      set({ watchlist: [...get().watchlist, assetId] });
      persist();
    },
    removeFromWatchlist: (assetId) => {
      set({ watchlist: get().watchlist.filter((id) => id !== assetId) });
      persist();
    },
    reorderWatchlist: (assetIds) => {
      set({ watchlist: [...new Set(assetIds)] });
      persist();
    },
    addAlarm: (alarm) => {
      const created: PriceAlarm = {
        ...alarm,
        id:
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `alarm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        createdAt: Date.now(),
        triggeredAt: null,
      };
      set({ alarms: [...get().alarms, created] });
      persist();
      return created;
    },
    removeAlarm: (id) => {
      set({ alarms: get().alarms.filter((alarm) => alarm.id !== id) });
      persist();
    },
    triggerAlarm: (id) => {
      const triggeredAt = Date.now();
      set({
        alarms: get().alarms.map((alarm) => (alarm.id === id ? { ...alarm, triggeredAt } : alarm)),
      });
      persist();
    },
    clearTriggeredAlarms: () => {
      set({
        alarms: get().alarms.filter((alarm) => alarm.triggeredAt == null),
      });
      persist();
    },
    setAdminToken: (adminToken) => set({ adminToken }),
  };
});
