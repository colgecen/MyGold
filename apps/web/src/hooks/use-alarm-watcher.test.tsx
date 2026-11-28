import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import type { AssetQuote } from "@mygold/shared";
import { useAlarmWatcher } from "@/hooks/use-alarm-watcher";
import { useMarketStore } from "@/stores/market";
import { useSettingsStore } from "@/stores/settings";
import { useToastStore } from "@/stores/toast";

function quote(priceTry: number): AssetQuote {
  return {
    assetId: "GRAM_ALTIN",
    unit: "g",
    priceTry,
    priceUsd: priceTry / 46,
    changePctTry: 0,
    changePctUsd: 0,
    changeAbsTry: 0,
    changeAbsUsd: 0,
    previousCloseTry: priceTry,
    previousCloseUsd: priceTry / 46,
    status: "live",
    source: "twelvedata",
    lastUpdated: Date.now(),
    delaySeconds: 0,
    sparkline: [],
    stale: false,
    ageMs: 0,
  };
}

describe("useAlarmWatcher", () => {
  beforeEach(() => {
    useToastStore.setState({ toasts: [] });
    useSettingsStore.setState({ alarms: [], locale: "tr" });
    useMarketStore.setState({
      quotes: {},
      socket: "open",
      tickCount: 0,
      providers: [],
      connection: "live",
      mode: "live",
      serverTime: 0,
      lastMessageAt: null,
      lastTickAt: null,
    });
  });

  it("triggers an alarm once the price crosses the target", () => {
    useSettingsStore
      .getState()
      .addAlarm({ assetId: "GRAM_ALTIN", direction: "above", target: 6000, currency: "TRY" });

    renderHook(() => useAlarmWatcher());

    act(() => {
      useMarketStore.getState().applyTick([quote(6100)], Date.now());
    });

    const alarms = useSettingsStore.getState().alarms;
    expect(alarms).toHaveLength(1);
    expect(alarms[0]?.triggeredAt).not.toBeNull();
    expect(useToastStore.getState().toasts[0]?.title).toBe("Alarm tetiklendi");
  });

  it("does not trigger while the price is below the target", () => {
    useSettingsStore
      .getState()
      .addAlarm({ assetId: "GRAM_ALTIN", direction: "above", target: 7000, currency: "TRY" });

    renderHook(() => useAlarmWatcher());

    act(() => {
      useMarketStore.getState().applyTick([quote(6100)], Date.now());
    });

    expect(useSettingsStore.getState().alarms[0]?.triggeredAt).toBeNull();
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });

  it("does not fire when the socket is not open", () => {
    useSettingsStore
      .getState()
      .addAlarm({ assetId: "GRAM_ALTIN", direction: "above", target: 6000, currency: "TRY" });
    useMarketStore.setState({ socket: "closed" });

    renderHook(() => useAlarmWatcher());

    act(() => {
      useMarketStore.getState().applyTick([quote(6100)], Date.now());
    });

    expect(useSettingsStore.getState().alarms[0]?.triggeredAt).toBeNull();
  });

  it("supports downward alarms", () => {
    useSettingsStore
      .getState()
      .addAlarm({ assetId: "GRAM_ALTIN", direction: "below", target: 6000, currency: "TRY" });

    renderHook(() => useAlarmWatcher());

    act(() => {
      useMarketStore.getState().applyTick([quote(5900)], Date.now());
    });

    expect(useSettingsStore.getState().alarms[0]?.triggeredAt).not.toBeNull();
  });
});
