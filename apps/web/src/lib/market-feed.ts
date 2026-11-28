import type { WsServerMessage } from "@mygold/shared";
import { useMarketStore } from "@/stores/market";

const PING_INTERVAL_MS = 20_000;
const SILENCE_LIMIT_MS = 25_000;
const MAX_BACKOFF_MS = 15_000;

function resolveUrl(): string {
  const configured = import.meta.env.VITE_WS_URL as string | undefined;
  if (configured) return configured;
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws`;
}

class MarketSocket {
  private socket: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private watchdogTimer: number | null = null;
  private attempts = 0;
  private started = false;

  connect(): void {
    if (this.started) return;
    this.started = true;
    this.open();
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", this.handleVisibility);
    }
  }

  reconnect(): void {
    if (!this.started) {
      this.started = true;
      if (typeof document !== "undefined") {
        document.addEventListener("visibilitychange", this.handleVisibility);
      }
    }
    this.attempts = 0;
    this.restart();
  }

  disconnect(): void {
    this.started = false;
    this.clearTimers();
    if (typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.handleVisibility);
    }
    if (this.socket) {
      this.socket.onclose = null;
      this.socket.close();
      this.socket = null;
    }
    useMarketStore.getState().markDisconnected();
  }

  private handleVisibility = (): void => {
    if (document.visibilityState === "visible" && this.started) {
      const state = useMarketStore.getState();
      if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
        this.open();
      } else if (state.lastMessageAt && Date.now() - state.lastMessageAt > SILENCE_LIMIT_MS) {
        this.restart();
      }
    }
  };

  private open(): void {
    if (!this.started) return;
    if (this.socket && this.socket.readyState <= WebSocket.OPEN) return;
    const store = useMarketStore.getState();
    store.setSocket("connecting");

    let socket: WebSocket;
    try {
      socket = new WebSocket(resolveUrl());
    } catch {
      store.markDisconnected();
      this.scheduleReconnect();
      return;
    }
    this.socket = socket;

    socket.onopen = () => {
      this.attempts = 0;
      useMarketStore.getState().setSocket("open");
      socket.send(JSON.stringify({ type: "ping" }));
    };

    socket.onmessage = (event) => {
      if (typeof event.data !== "string") return;
      let message: WsServerMessage;
      try {
        message = JSON.parse(event.data) as WsServerMessage;
      } catch {
        return;
      }
      const state = useMarketStore.getState();
      switch (message.type) {
        case "hello":
          state.setMode(message.mode);
          break;
        case "snapshot":
          state.applySnapshot(message.snapshot);
          break;
        case "tick":
          state.applyTick(message.quotes, message.serverTime);
          break;
        case "provider_status":
          state.applyProviders(message.providers);
          break;
        case "pong":
          state.setSocket("open");
          break;
        case "error":
          break;
      }
    };

    socket.onclose = () => {
      if (this.socket === socket) this.socket = null;
      if (!this.started) return;
      useMarketStore.getState().markDisconnected();
      this.scheduleReconnect();
    };

    socket.onerror = () => {
      if (socket.readyState !== WebSocket.CLOSED) {
        try {
          socket.close();
        } catch {
          // Ignore close errors.
        }
      }
    };

    this.startTimers();
  }

  private startTimers(): void {
    this.clearTimers();
    this.pingTimer = window.setInterval(() => {
      if (this.socket?.readyState === WebSocket.OPEN) {
        this.socket.send(JSON.stringify({ type: "ping" }));
      }
    }, PING_INTERVAL_MS);

    this.watchdogTimer = window.setInterval(() => {
      const state = useMarketStore.getState();
      if (!state.lastMessageAt) {
        if (state.socket === "open") {
          useMarketStore.getState().setSocket("connecting");
        }
        return;
      }
      if (Date.now() - state.lastMessageAt > SILENCE_LIMIT_MS) {
        this.restart();
      }
    }, 5000);
  }

  private restart(): void {
    if (this.socket) {
      this.socket.onclose = null;
      try {
        this.socket.close();
      } catch {
        // Ignore close errors.
      }
      this.socket = null;
    }
    useMarketStore.getState().markDisconnected();
    this.scheduleReconnect();
  }

  private scheduleReconnect(): void {
    if (!this.started || this.reconnectTimer != null) return;
    const delay = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** Math.min(this.attempts, 4));
    this.attempts += 1;
    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.open();
    }, delay);
  }

  private clearTimers(): void {
    if (this.pingTimer != null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.watchdogTimer != null) {
      window.clearInterval(this.watchdogTimer);
      this.watchdogTimer = null;
    }
    if (this.reconnectTimer != null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }
}

export const marketSocket = new MarketSocket();
