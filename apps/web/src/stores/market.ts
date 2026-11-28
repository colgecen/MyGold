import { create } from "zustand";
import {
  DELAY_AFTER_MS,
  STALE_AFTER_MS,
  type AssetId,
  type AssetQuote,
  type ConnectionStatus,
  type DataStatus,
  type MarketSnapshot,
  type ProviderHealth,
} from "@mygold/shared";

export type SocketState = "connecting" | "open" | "closed";

interface MarketState {
  quotes: Partial<Record<AssetId, AssetQuote>>;
  providers: ProviderHealth[];
  mode: "live" | "mock";
  connection: ConnectionStatus;
  serverTime: number;
  socket: SocketState;
  lastMessageAt: number | null;
  lastTickAt: number | null;
  tickCount: number;
  applySnapshot: (snapshot: MarketSnapshot) => void;
  applyTick: (quotes: AssetQuote[], serverTime: number) => void;
  applyProviders: (providers: ProviderHealth[]) => void;
  setSocket: (socket: SocketState) => void;
  markDisconnected: () => void;
  setMode: (mode: "live" | "mock") => void;
}

export const useMarketStore = create<MarketState>((set, get) => ({
  quotes: {},
  providers: [],
  mode: "mock",
  connection: "no_connection",
  serverTime: 0,
  socket: "connecting",
  lastMessageAt: null,
  lastTickAt: null,
  tickCount: 0,

  applySnapshot: (snapshot) =>
    set({
      quotes: snapshot.quotes,
      providers: snapshot.providers,
      mode: snapshot.mode,
      connection: snapshot.connection,
      serverTime: snapshot.serverTime,
      lastMessageAt: Date.now(),
      lastTickAt: Date.now(),
    }),

  applyTick: (quotes, serverTime) => {
    const merged = { ...get().quotes };
    for (const quote of quotes) merged[quote.assetId] = quote;
    set({
      quotes: merged,
      serverTime,
      connection: "live",
      lastMessageAt: Date.now(),
      lastTickAt: Date.now(),
      tickCount: get().tickCount + 1,
    });
  },

  applyProviders: (providers) => set({ providers }),

  setSocket: (socket) =>
    set((state) => ({
      socket,
      connection: socket === "open" ? state.connection : "no_connection",
    })),

  markDisconnected: () =>
    set({
      socket: "closed",
      connection: "no_connection",
    }),

  setMode: (mode) => set({ mode }),
}));

export function effectiveStatus(
  quote: AssetQuote | undefined,
  socket: SocketState,
  now: number,
): DataStatus | "no_connection" {
  if (!quote) return "unavailable";
  if (socket !== "open") return "no_connection";
  if (quote.status === "demo" || quote.status === "estimated") return quote.status;
  if (quote.status === "unavailable") return "unavailable";
  const age = quote.lastUpdated > 0 ? now - quote.lastUpdated : Number.POSITIVE_INFINITY;
  if (age > STALE_AFTER_MS) return "stale";
  if (quote.status === "delayed" || age > DELAY_AFTER_MS || quote.delaySeconds >= 30) {
    return "delayed";
  }
  return "live";
}

export function quoteAgeMs(quote: AssetQuote | undefined, now: number): number {
  if (!quote || quote.lastUpdated <= 0) return Number.POSITIVE_INFINITY;
  return Math.max(0, now - quote.lastUpdated);
}
