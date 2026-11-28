import type { FastifyInstance } from "fastify";
import type { WebSocket } from "ws";
import {
  wsClientMessageSchema,
  type AssetId,
  type AssetQuote,
  type MarketSnapshot,
  type WsServerMessage,
} from "@mygold/shared";
import { logger } from "../logger.js";
import { marketEngine } from "../services/market.js";

interface ClientState {
  socket: WebSocket;
  assetIds: Set<AssetId> | null;
  alive: boolean;
}

function isOpen(socket: WebSocket): boolean {
  return socket.readyState === 1;
}

export async function wsRoutes(app: FastifyInstance): Promise<void> {
  const clients = new Map<WebSocket, ClientState>();

  const send = (state: ClientState, message: WsServerMessage): void => {
    if (!isOpen(state.socket)) return;
    if (state.socket.bufferedAmount > 1_000_000) return;
    try {
      state.socket.send(JSON.stringify(message));
    } catch (error) {
      logger.warn({ err: error }, "WebSocket send failed");
    }
  };

  const filterQuotes = (state: ClientState, quotes: AssetQuote[]): AssetQuote[] => {
    if (!state.assetIds) return quotes;
    return quotes.filter((quote) => state.assetIds?.has(quote.assetId));
  };

  const filterSnapshot = (state: ClientState, snapshot: MarketSnapshot): MarketSnapshot => {
    if (!state.assetIds) return snapshot;
    const quotes: MarketSnapshot["quotes"] = {};
    for (const [assetId, quote] of Object.entries(snapshot.quotes)) {
      if (quote && state.assetIds.has(assetId as AssetId)) {
        quotes[assetId as AssetId] = quote;
      }
    }
    return { ...snapshot, quotes };
  };

  const offTick = marketEngine.onTick((message) => {
    for (const state of clients.values()) {
      send(state, { ...message, quotes: filterQuotes(state, message.quotes) });
    }
  });

  const offProviders = marketEngine.onProviders((message) => {
    for (const state of clients.values()) send(state, message);
  });

  const offReset = marketEngine.onReset((snapshot) => {
    for (const state of clients.values()) {
      send(state, { type: "snapshot", snapshot: filterSnapshot(state, snapshot) });
    }
  });

  const heartbeat = setInterval(() => {
    for (const state of clients.values()) {
      if (!state.alive) {
        clients.delete(state.socket);
        try {
          state.socket.terminate();
        } catch {
          // Socket already closed.
        }
        continue;
      }
      state.alive = false;
      try {
        state.socket.ping();
      } catch {
        // Socket already closed.
      }
    }
  }, 30_000);
  heartbeat.unref();

  app.get("/ws", { websocket: true }, (socket) => {
    const state: ClientState = { socket, assetIds: null, alive: true };
    clients.set(socket, state);

    send(state, {
      type: "hello",
      serverTime: Date.now(),
      mode: marketEngine.getStatus().mode,
    });
    send(state, { type: "snapshot", snapshot: marketEngine.getSnapshot() });

    socket.on("message", (raw) => {
      let json: unknown;
      try {
        json = JSON.parse(raw.toString());
      } catch {
        send(state, { type: "error", code: "invalid_json", message: "Message must be JSON." });
        return;
      }
      const parsed = wsClientMessageSchema.safeParse(json);
      if (!parsed.success) {
        send(state, {
          type: "error",
          code: "invalid_message",
          message: "Unsupported WebSocket message.",
        });
        return;
      }
      if (parsed.data.type === "ping") {
        send(state, { type: "pong", serverTime: Date.now() });
        return;
      }
      state.assetIds = new Set(parsed.data.assetIds);
      const snapshot = marketEngine.getSnapshot();
      send(state, {
        type: "tick",
        serverTime: snapshot.serverTime,
        quotes: filterQuotes(
          state,
          Object.values(snapshot.quotes).filter((quote): quote is AssetQuote => Boolean(quote)),
        ),
      });
    });

    socket.on("pong", () => {
      state.alive = true;
    });

    socket.on("close", () => {
      clients.delete(socket);
    });

    socket.on("error", (error) => {
      logger.warn({ err: error }, "WebSocket client error");
      clients.delete(socket);
    });
  });

  app.addHook("onClose", async () => {
    clearInterval(heartbeat);
    offTick();
    offProviders();
    offReset();
    for (const state of clients.values()) {
      try {
        state.socket.close();
      } catch {
        // Socket already closed.
      }
    }
    clients.clear();
  });
}
