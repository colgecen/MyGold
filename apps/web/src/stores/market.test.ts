import { beforeEach, describe, expect, it } from "vitest";
import {
  DELAY_AFTER_MS,
  STALE_AFTER_MS,
  type AssetQuote,
  type MarketSnapshot,
} from "@mygold/shared";
import { effectiveStatus, quoteAgeMs, useMarketStore } from "@/stores/market";

function quote(overrides: Partial<AssetQuote> = {}): AssetQuote {
  return {
    assetId: "GRAM_ALTIN",
    unit: "g",
    priceTry: 6000,
    priceUsd: 130,
    changePctTry: 0.5,
    changePctUsd: 0.4,
    changeAbsTry: 30,
    changeAbsUsd: 0.5,
    previousCloseTry: 5970,
    previousCloseUsd: 129.5,
    status: "live",
    source: "twelvedata",
    lastUpdated: 1_000_000,
    delaySeconds: 0,
    sparkline: [1, 2, 3],
    stale: false,
    ageMs: 0,
    ...overrides,
  };
}

describe("market status resolution", () => {
  beforeEach(() => {
    useMarketStore.setState({
      quotes: {},
      providers: [],
      mode: "mock",
      connection: "no_connection",
      serverTime: 0,
      socket: "open",
      lastMessageAt: null,
      lastTickAt: null,
      tickCount: 0,
    });
  });

  it("reports live within 30 seconds of the last update", () => {
    const now = 1_000_000 + 5_000;
    expect(effectiveStatus(quote(), "open", now)).toBe("live");
  });

  it("marks a quote delayed after 30 seconds", () => {
    const now = 1_000_000 + DELAY_AFTER_MS + 1;
    expect(effectiveStatus(quote(), "open", now)).toBe("delayed");
  });

  it("marks a quote stale after two minutes", () => {
    const now = 1_000_000 + STALE_AFTER_MS + 1;
    expect(effectiveStatus(quote(), "open", now)).toBe("stale");
  });

  it("never reports live data when the socket is down", () => {
    expect(effectiveStatus(quote(), "closed", 1_000_000)).toBe("no_connection");
    expect(effectiveStatus(quote(), "connecting", 1_000_000)).toBe("no_connection");
  });

  it("keeps demo and estimated badges regardless of age", () => {
    const now = 1_000_000 + STALE_AFTER_MS * 5;
    expect(effectiveStatus(quote({ status: "demo" }), "open", now)).toBe("demo");
    expect(effectiveStatus(quote({ status: "estimated" }), "open", now)).toBe("estimated");
  });

  it("reports unavailable for a missing quote", () => {
    expect(effectiveStatus(undefined, "open", 1_000_000)).toBe("unavailable");
  });

  it("treats an explicit provider delay as delayed", () => {
    expect(effectiveStatus(quote({ status: "delayed" }), "open", 1_000_000)).toBe("delayed");
    expect(effectiveStatus(quote({ delaySeconds: 45 }), "open", 1_000_000)).toBe("delayed");
  });

  it("clamps negative ages and reports infinity without a timestamp", () => {
    expect(quoteAgeMs(quote(), 999_000)).toBe(0);
    expect(quoteAgeMs(quote({ lastUpdated: 0 }), 1_000_000)).toBe(Number.POSITIVE_INFINITY);
    expect(quoteAgeMs(undefined, 1_000_000)).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("market store", () => {
  beforeEach(() => {
    useMarketStore.setState({
      quotes: {},
      providers: [],
      mode: "mock",
      connection: "no_connection",
      serverTime: 0,
      socket: "connecting",
      lastMessageAt: null,
      lastTickAt: null,
      tickCount: 0,
    });
  });

  it("applies a snapshot and marks the connection state", () => {
    const snapshot: MarketSnapshot = {
      serverTime: 1_700_000_000_000,
      connection: "live",
      mode: "mock",
      quotes: { GRAM_ALTIN: quote() },
      providers: [],
    };
    useMarketStore.getState().applySnapshot(snapshot);
    const state = useMarketStore.getState();
    expect(state.quotes.GRAM_ALTIN?.priceTry).toBe(6000);
    expect(state.connection).toBe("live");
    expect(state.mode).toBe("mock");
    expect(state.serverTime).toBe(1_700_000_000_000);
  });

  it("merges ticks and counts them", () => {
    useMarketStore.getState().applySnapshot({
      serverTime: 1,
      connection: "live",
      mode: "live",
      quotes: { GRAM_ALTIN: quote(), GUMUS: quote({ assetId: "GUMUS", priceTry: 80 }) },
      providers: [],
    });
    useMarketStore.getState().applyTick([quote({ priceTry: 6100 })], 2);
    const state = useMarketStore.getState();
    expect(state.quotes.GRAM_ALTIN?.priceTry).toBe(6100);
    expect(state.quotes.GUMUS?.priceTry).toBe(80);
    expect(state.tickCount).toBe(1);
    expect(state.connection).toBe("live");
  });

  it("drops to no_connection when the socket closes", () => {
    useMarketStore.getState().applySnapshot({
      serverTime: 1,
      connection: "live",
      mode: "live",
      quotes: { GRAM_ALTIN: quote() },
      providers: [],
    });
    useMarketStore.getState().markDisconnected();
    const state = useMarketStore.getState();
    expect(state.socket).toBe("closed");
    expect(state.connection).toBe("no_connection");
  });
});
