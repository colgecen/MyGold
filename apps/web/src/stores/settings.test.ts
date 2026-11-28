import { beforeEach, describe, expect, it } from "vitest";
import { useSettingsStore } from "@/stores/settings";

const STORAGE_KEY = "mygold.settings.v1";

function resetStore(): void {
  useSettingsStore.setState({
    theme: "pink",
    locale: "tr",
    currency: "TRY",
    localStorageEnabled: false,
    watchlist: ["GRAM_ALTIN", "ONS_ALTIN"],
    alarms: [],
    adminToken: "",
  });
}

describe("settings store", () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetStore();
  });

  it("starts with local storage off and writes nothing", () => {
    useSettingsStore.getState().setTheme("black");
    useSettingsStore.getState().setCurrency("USD");
    expect(useSettingsStore.getState().localStorageEnabled).toBe(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("persists settings only after local storage is enabled", () => {
    useSettingsStore.getState().setLocalStorageEnabled(true);
    useSettingsStore.getState().setTheme("white");
    useSettingsStore.getState().setLocale("en");

    const raw = window.localStorage.getItem(STORAGE_KEY);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw ?? "{}") as Record<string, unknown>;
    expect(parsed.theme).toBe("white");
    expect(parsed.locale).toBe("en");
    expect(parsed.localStorageEnabled).toBe(true);
  });

  it("never stores provider keys or an admin token", () => {
    useSettingsStore.getState().setLocalStorageEnabled(true);
    useSettingsStore.getState().setAdminToken("super-secret-token");
    const raw = window.localStorage.getItem(STORAGE_KEY) ?? "";
    expect(raw).not.toContain("super-secret-token");
    expect(raw).not.toContain("adminToken");
  });

  it("clears the persisted payload when storage is disabled", () => {
    useSettingsStore.getState().setLocalStorageEnabled(true);
    useSettingsStore.getState().setTheme("black");
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    useSettingsStore.getState().setLocalStorageEnabled(false);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it("toggles the watchlist without duplicates and keeps order on reorder", () => {
    const { toggleWatch, reorderWatchlist } = useSettingsStore.getState();
    expect(toggleWatch("GUMUS")).toBe(true);
    expect(useSettingsStore.getState().watchlist).toEqual(["GRAM_ALTIN", "ONS_ALTIN", "GUMUS"]);
    expect(toggleWatch("GRAM_ALTIN")).toBe(false);
    expect(useSettingsStore.getState().watchlist).toEqual(["ONS_ALTIN", "GUMUS"]);

    reorderWatchlist(["GUMUS", "ONS_ALTIN"]);
    expect(useSettingsStore.getState().watchlist).toEqual(["GUMUS", "ONS_ALTIN"]);
  });

  it("creates alarms with an id and clears them when triggered", () => {
    const alarm = useSettingsStore
      .getState()
      .addAlarm({ assetId: "GRAM_ALTIN", direction: "above", target: 7000, currency: "TRY" });

    expect(alarm.id).toBeTruthy();
    expect(alarm.triggeredAt).toBeNull();
    expect(useSettingsStore.getState().alarms).toHaveLength(1);

    useSettingsStore.getState().triggerAlarm(alarm.id);
    expect(useSettingsStore.getState().alarms[0]?.triggeredAt).toBeTypeOf("number");

    useSettingsStore.getState().clearTriggeredAlarms();
    expect(useSettingsStore.getState().alarms).toHaveLength(0);
  });
});
