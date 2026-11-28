import {
  PROVIDERS,
  type AdminProviderView,
  type Candle,
  type Interval,
  type ProviderHealth,
  type ProviderId,
  type ProviderKeySource,
  type ProviderSymbol,
  type Range,
} from "@mygold/shared";
import { config, hasAnyProviderKey } from "../config.js";
import { CircuitBreaker } from "../lib/circuit-breaker.js";
import { ProviderError } from "../lib/errors.js";
import { ProviderRateLimiter } from "../lib/rate-limiter.js";
import { secretVault } from "../lib/secrets.js";
import { logger } from "../logger.js";
import { GoldApiProvider } from "./goldapi.js";
import { MetalsApiProvider } from "./metalsapi.js";
import { MockProvider } from "./mock.js";
import { TcmbProvider } from "./tcmb.js";
import { TwelveDataProvider } from "./twelvedata.js";
import type { ProviderQuote, ProviderTestResult, QuoteProvider } from "./types.js";

interface ProviderRuntime {
  provider: QuoteProvider;
  breaker: CircuitBreaker;
  configured: boolean;
  keySource: ProviderKeySource;
  maskedKey: string | null;
  latencyMs: number | null;
  lastSuccessAt: number | null;
  lastErrorAt: number | null;
  lastError: string | null;
  errorCount: number;
  delaySeconds: number;
}

const CHAINS: Record<ProviderSymbol, ProviderId[]> = {
  XAU_USD: ["twelvedata", "goldapi"],
  XAG_USD: ["twelvedata", "goldapi"],
  XPT_USD: ["twelvedata", "goldapi"],
  XPD_USD: ["twelvedata", "goldapi"],
  USD_TRY: ["twelvedata", "tcmb"],
  COPPER_USD_T: ["metalsapi"],
  ALUMINUM_USD_T: ["metalsapi"],
  NICKEL_USD_T: ["metalsapi"],
  ZINC_USD_T: ["metalsapi"],
};

function maskKey(key: string): string {
  if (key.length <= 4) return "••••";
  return `••••${key.slice(-4)}`;
}

export class ProviderRegistry {
  private readonly runtimes = new Map<ProviderId, ProviderRuntime>();
  private readonly limiter: ProviderRateLimiter;
  private mode: "live" | "mock";
  private readonly listeners = new Set<() => void>();

  constructor() {
    this.limiter = new ProviderRateLimiter({
      twelvedata: config.providers.twelvedata.rpm,
      goldapi: config.providers.goldapi.rpm,
      metalsapi: config.providers.metalsapi.rpm,
      tcmb: config.providers.tcmb.rpm,
    });
    this.register(new TwelveDataProvider());
    this.register(new GoldApiProvider());
    this.register(new MetalsApiProvider(config.providers.metalsapi.delaySeconds));
    this.register(new TcmbProvider());
    this.register(new MockProvider());
    this.mode = this.computeMode();
  }

  private register(provider: QuoteProvider): void {
    this.runtimes.set(provider.id, {
      provider,
      breaker: new CircuitBreaker(3, 60_000),
      configured: false,
      keySource: "none",
      maskedKey: null,
      latencyMs: null,
      lastSuccessAt: null,
      lastErrorAt: null,
      lastError: null,
      errorCount: 0,
      delaySeconds: PROVIDERS[provider.id].delaySeconds,
    });
  }

  private computeMode(): "live" | "mock" {
    if (config.dataMode === "mock") return "mock";
    if (config.dataMode === "live") return "live";
    return hasAnyProviderKey() || this.hasVaultKey() ? "live" : "mock";
  }

  private hasVaultKey(): boolean {
    return (
      secretVault.get("twelvedata") != null ||
      secretVault.get("goldapi") != null ||
      secretVault.get("metalsapi") != null
    );
  }

  async init(): Promise<void> {
    await secretVault.init();
    this.refreshAll();
  }

  getMode(): "live" | "mock" {
    return this.mode;
  }

  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emitChange(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (error) {
        logger.warn({ err: error }, "Provider registry listener failed");
      }
    }
  }

  refreshAll(): void {
    const nextMode = this.computeMode();
    const modeChanged = nextMode !== this.mode;
    this.mode = nextMode;
    for (const runtime of this.runtimes.values()) {
      this.refreshRuntime(runtime);
    }
    if (modeChanged) {
      logger.info({ mode: this.mode }, "Data mode changed");
      this.emitChange();
    }
  }

  refreshProvider(providerId: ProviderId): void {
    const runtime = this.runtimes.get(providerId);
    if (!runtime) return;
    runtime.breaker.reset();
    this.limiter.setRpm(providerId, this.rpmFor(providerId));
    this.refreshRuntime(runtime);
    const nextMode = this.computeMode();
    if (nextMode !== this.mode) {
      this.mode = nextMode;
      logger.info({ mode: this.mode }, "Data mode changed");
      this.emitChange();
    }
  }

  private rpmFor(providerId: ProviderId): number {
    if (providerId === "mock" || providerId === "tcmb") {
      return providerId === "tcmb" ? config.providers.tcmb.rpm : 60;
    }
    return config.providers[providerId].rpm;
  }

  private refreshRuntime(runtime: ProviderRuntime): void {
    const id = runtime.provider.id;
    if (id === "mock" || id === "tcmb") {
      runtime.configured = true;
      runtime.keySource = "none";
      runtime.maskedKey = null;
      return;
    }
    const resolved = this.resolveKey(id);
    runtime.configured = resolved != null;
    runtime.keySource = resolved?.source ?? "none";
    runtime.maskedKey = resolved ? maskKey(resolved.key) : null;
  }

  resolveKey(providerId: ProviderId): { key: string; source: "ui" | "env" } | null {
    if (providerId === "mock" || providerId === "tcmb") return { key: "", source: "env" };
    const vaultKey = secretVault.get(providerId);
    if (vaultKey) return { key: vaultKey.key, source: "ui" };
    const envKey = config.providers[providerId].key;
    if (envKey) return { key: envKey, source: "env" };
    return null;
  }

  private keySourceFor(providerId: ProviderId): ProviderKeySource {
    const resolved = this.resolveKey(providerId);
    if (!resolved) return "none";
    return resolved.source;
  }

  private runtime(providerId: ProviderId): ProviderRuntime {
    const runtime = this.runtimes.get(providerId);
    if (!runtime) throw new Error(`Unknown provider ${providerId}`);
    return runtime;
  }

  private chainFor(symbol: ProviderSymbol): ProviderId[] {
    if (this.mode === "mock") return ["mock"];
    return CHAINS[symbol] ?? [];
  }

  async fetchQuotes(symbols: ProviderSymbol[]): Promise<Map<ProviderSymbol, ProviderQuote>> {
    const results = new Map<ProviderSymbol, ProviderQuote>();
    if (!symbols.length) return results;
    if (this.mode === "mock") {
      const runtime = this.runtime("mock");
      const started = Date.now();
      try {
        const quotes = await runtime.provider.fetchQuotes(symbols, "");
        for (const quote of quotes) results.set(quote.symbol, quote);
        this.recordSuccess(runtime, Date.now() - started);
      } catch (error) {
        this.recordFailure(runtime, error);
      }
      return results;
    }

    const pending = new Map<ProviderSymbol, number>();
    for (const symbol of symbols) {
      const chain = this.chainFor(symbol).filter((id) => this.isUsable(id));
      if (chain.length) pending.set(symbol, 0);
    }
    const chains = new Map<ProviderSymbol, ProviderId[]>();
    for (const symbol of symbols) {
      chains.set(symbol, this.chainFor(symbol).filter((id) => this.isUsable(id)));
    }

    for (let round = 0; round < 3 && pending.size > 0; round += 1) {
      const groups = new Map<ProviderId, ProviderSymbol[]>();
      for (const [symbol, index] of pending) {
        const chain = chains.get(symbol) ?? [];
        const providerId = chain[index];
        if (!providerId) {
          pending.delete(symbol);
          continue;
        }
        const group = groups.get(providerId) ?? [];
        group.push(symbol);
        groups.set(providerId, group);
      }
      if (!groups.size) break;

      for (const [providerId, groupSymbols] of groups) {
        const runtime = this.runtime(providerId);
        const resolved = this.resolveKey(providerId);
        if (!resolved) {
          for (const symbol of groupSymbols) this.advance(pending, symbol, chains);
          continue;
        }
        if (!runtime.breaker.canRequest()) {
          for (const symbol of groupSymbols) this.advance(pending, symbol, chains);
          continue;
        }
        const cost = runtime.provider.requestCost(groupSymbols);
        if (cost > 0 && !this.limiter.tryTake(providerId, cost)) {
          continue;
        }
        const started = Date.now();
        try {
          const quotes = await runtime.provider.fetchQuotes(groupSymbols, resolved.key);
          for (const quote of quotes) {
            results.set(quote.symbol, quote);
            pending.delete(quote.symbol);
          }
          for (const symbol of groupSymbols) {
            if (!results.has(symbol)) this.advance(pending, symbol, chains);
          }
          this.recordSuccess(runtime, Date.now() - started, quotes);
        } catch (error) {
          this.recordFailure(runtime, error);
          for (const symbol of groupSymbols) {
            if (!results.has(symbol)) this.advance(pending, symbol, chains);
          }
        }
      }
    }
    return results;
  }

  private advance(
    pending: Map<ProviderSymbol, number>,
    symbol: ProviderSymbol,
    chains: Map<ProviderSymbol, ProviderId[]>,
  ): void {
    const index = pending.get(symbol);
    if (index == null) return;
    const chain = chains.get(symbol) ?? [];
    if (index + 1 < chain.length) pending.set(symbol, index + 1);
    else pending.delete(symbol);
  }

  private isUsable(providerId: ProviderId): boolean {
    const runtime = this.runtimes.get(providerId);
    if (!runtime) return false;
    if (providerId === "mock") return true;
    return runtime.configured;
  }

  private recordSuccess(runtime: ProviderRuntime, latencyMs: number, quotes: ProviderQuote[] = []): void {
    runtime.breaker.recordSuccess();
    runtime.latencyMs = latencyMs;
    runtime.lastSuccessAt = Date.now();
    runtime.lastError = null;
    const maxDelay = quotes.reduce((max, quote) => Math.max(max, quote.delaySeconds), 0);
    if (maxDelay > 0) runtime.delaySeconds = maxDelay;
  }

  private recordFailure(runtime: ProviderRuntime, error: unknown): void {
    runtime.breaker.recordFailure();
    runtime.lastErrorAt = Date.now();
    runtime.errorCount += 1;
    runtime.lastError = error instanceof Error ? error.message : "Unknown provider error";
    const retryable = error instanceof ProviderError ? error.retryable : true;
    logger.warn(
      { provider: runtime.provider.id, retryable, err: runtime.lastError },
      "Provider request failed",
    );
  }

  healthSnapshot(): ProviderHealth[] {
    const ids: ProviderId[] = ["twelvedata", "goldapi", "metalsapi", "tcmb", "mock"];
    return ids.map((id) => this.healthFor(id));
  }

  private healthFor(id: ProviderId): ProviderHealth {
    const runtime = this.runtime(id);
    const configured = id === "mock" || runtime.configured;
    const circuitState = runtime.breaker.snapshot().state;
    let status: ProviderHealth["status"];
    if (id === "mock") status = "ok";
    else if (!configured) status = "disabled";
    else if (circuitState === "open") status = "down";
    else if (
      runtime.lastErrorAt != null &&
      (runtime.lastSuccessAt == null || runtime.lastErrorAt > runtime.lastSuccessAt)
    ) {
      status = "degraded";
    } else status = "ok";
    return {
      providerId: id,
      status,
      latencyMs: runtime.latencyMs,
      lastSuccessAt: runtime.lastSuccessAt,
      lastErrorAt: runtime.lastErrorAt,
      errorCount: runtime.errorCount,
      circuitState,
      configured,
      keySource: this.keySourceFor(id),
      maskedKey: id === "mock" || id === "tcmb" ? null : runtime.maskedKey,
      delaySeconds: runtime.delaySeconds,
    };
  }

  adminSnapshot(): AdminProviderView[] {
    const ids: ProviderId[] = ["twelvedata", "goldapi", "metalsapi", "tcmb", "mock"];
    return ids.map((id) => {
      const meta = PROVIDERS[id];
      return {
        ...this.healthFor(id),
        name: meta.name,
        docsUrl: meta.docsUrl,
        signupUrl: meta.signupUrl,
        requiresKey: meta.requiresKey,
        supports: meta.supports,
        notes: meta.notes,
      };
    });
  }

  rateLimitSnapshot(providerId: ProviderId): ReturnType<ProviderRateLimiter["snapshot"]> {
    return this.limiter.snapshot(providerId);
  }

  async testProvider(providerId: ProviderId, overrideKey?: string): Promise<ProviderTestResult> {
    const runtime = this.runtime(providerId);
    const resolved = this.resolveKey(providerId);
    const key = overrideKey?.trim() || resolved?.key || "";
    if (runtime.provider.requiresKey && !key) {
      throw new ProviderError(providerId, "API key is required for this provider", {
        retryable: false,
      });
    }
    const started = Date.now();
    try {
      const result = await runtime.provider.testKey(key);
      runtime.latencyMs = result.latencyMs;
      runtime.lastSuccessAt = Date.now();
      runtime.lastError = null;
      return result;
    } catch (error) {
      runtime.lastErrorAt = Date.now();
      runtime.lastError = error instanceof Error ? error.message : "Key test failed";
      runtime.errorCount += 1;
      if (error instanceof ProviderError) throw error;
      throw new ProviderError(
        providerId,
        error instanceof Error ? error.message : `Key test failed after ${Date.now() - started} ms`,
        { cause: error },
      );
    }
  }

  async fetchHistory(
    symbol: ProviderSymbol,
    range: Range,
    interval: Interval,
  ): Promise<{ candles: Candle[]; source: ProviderId } | null> {
    const chain = this.mode === "mock" ? ["mock" as ProviderId] : this.chainFor(symbol);
    for (const providerId of chain) {
      const runtime = this.runtimes.get(providerId);
      if (!runtime?.provider.fetchHistory) continue;
      if (providerId !== "mock" && !runtime.configured) continue;
      const resolved = this.resolveKey(providerId);
      if (!resolved) continue;
      try {
        const candles = await runtime.provider.fetchHistory(
          symbol,
          range,
          interval,
          resolved.key,
        );
        if (candles && candles.length) return { candles, source: providerId };
      } catch (error) {
        logger.warn(
          { provider: providerId, symbol, err: error instanceof Error ? error.message : error },
          "History request failed",
        );
      }
    }
    return null;
  }

  supportsHistory(symbol: ProviderSymbol): boolean {
    if (this.mode === "mock") return true;
    return this.chainFor(symbol).some((id) => {
      const runtime = this.runtimes.get(id);
      return Boolean(runtime?.configured && runtime.provider.fetchHistory);
    });
  }
}

export const providerRegistry = new ProviderRegistry();
