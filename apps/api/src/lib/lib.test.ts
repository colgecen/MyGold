import { describe, expect, it } from "vitest";
import { MemoryCache } from "./cache.js";
import { CircuitBreaker } from "./circuit-breaker.js";
import { ProviderRateLimiter } from "./rate-limiter.js";

describe("MemoryCache", () => {
  it("returns cached values before expiry and drops them after", () => {
    const cache = new MemoryCache<number>(1000);
    const now = Date.now();
    cache.set("key", 42, 1000);
    expect(cache.get("key", now + 10)).toBe(42);
    expect(cache.get("key", now + 2000)).toBeUndefined();
  });

  it("tracks hits and misses", () => {
    const cache = new MemoryCache<number>();
    cache.set("a", 1);
    cache.get("a");
    cache.get("missing");
    expect(cache.stats()).toMatchObject({ hits: 1, misses: 1 });
  });
});

describe("CircuitBreaker", () => {
  it("opens after the failure threshold and blocks requests", () => {
    const breaker = new CircuitBreaker(2, 1000);
    const now = Date.now();
    breaker.recordFailure(now);
    breaker.recordFailure(now);
    expect(breaker.snapshot().state).toBe("open");
    expect(breaker.canRequest(now + 10)).toBe(false);
  });

  it("allows a half-open probe after the cooldown", () => {
    const breaker = new CircuitBreaker(1, 1000);
    const now = Date.now();
    breaker.recordFailure(now);
    expect(breaker.canRequest(now + 1500)).toBe(true);
    expect(breaker.canRequest(now + 1500)).toBe(false);
  });

  it("closes again after a successful probe", () => {
    const breaker = new CircuitBreaker(1, 1000);
    const now = Date.now();
    breaker.recordFailure(now);
    breaker.canRequest(now + 1500);
    breaker.recordSuccess();
    expect(breaker.snapshot().state).toBe("closed");
    expect(breaker.canRequest(now + 1600)).toBe(true);
  });
});

describe("ProviderRateLimiter", () => {
  it("consumes tokens and reports retry delay", () => {
    const limiter = new ProviderRateLimiter({ twelvedata: 2 });
    expect(limiter.tryTake("twelvedata")).toBe(true);
    expect(limiter.tryTake("twelvedata")).toBe(true);
    expect(limiter.tryTake("twelvedata")).toBe(false);
    expect(limiter.retryAfterMs("twelvedata")).toBeGreaterThan(0);
  });

  it("resets the bucket when the rpm changes", () => {
    const limiter = new ProviderRateLimiter({ provider: 1 });
    limiter.tryTake("provider");
    expect(limiter.tryTake("provider")).toBe(false);
    limiter.setRpm("provider", 60);
    expect(limiter.tryTake("provider")).toBe(true);
  });
});
