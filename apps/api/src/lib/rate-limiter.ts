export interface BucketSnapshot {
  tokens: number;
  capacity: number;
  rpm: number;
  retryAfterMs: number;
}

export class TokenBucket {
  private tokens: number;
  private lastRefill: number;

  constructor(
    private readonly capacity: number,
    private readonly refillPerMs: number,
    now = Date.now(),
  ) {
    this.tokens = capacity;
    this.lastRefill = now;
  }

  private refill(now: number): void {
    if (now <= this.lastRefill) return;
    const elapsed = now - this.lastRefill;
    this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.refillPerMs);
    this.lastRefill = now;
  }

  tryTake(cost = 1, now = Date.now()): boolean {
    this.refill(now);
    if (this.tokens >= cost) {
      this.tokens -= cost;
      return true;
    }
    return false;
  }

  retryAfterMs(cost = 1, now = Date.now()): number {
    this.refill(now);
    if (this.tokens >= cost) return 0;
    const missing = cost - this.tokens;
    return Math.ceil(missing / this.refillPerMs);
  }

  snapshot(now = Date.now()): BucketSnapshot {
    this.refill(now);
    return {
      tokens: this.tokens,
      capacity: this.capacity,
      rpm: Math.round(this.refillPerMs * 60_000),
      retryAfterMs: this.retryAfterMs(1, now),
    };
  }
}

export class ProviderRateLimiter {
  private readonly buckets = new Map<string, TokenBucket>();

  constructor(private readonly rpmByProvider: Record<string, number>) {}

  private bucket(providerId: string): TokenBucket {
    const existing = this.buckets.get(providerId);
    if (existing) return existing;
    const rpm = Math.max(1, this.rpmByProvider[providerId] ?? 1);
    const bucket = new TokenBucket(rpm, rpm / 60_000);
    this.buckets.set(providerId, bucket);
    return bucket;
  }

  tryTake(providerId: string, cost = 1): boolean {
    return this.bucket(providerId).tryTake(cost);
  }

  retryAfterMs(providerId: string, cost = 1): number {
    return this.bucket(providerId).retryAfterMs(cost);
  }

  snapshot(providerId: string): BucketSnapshot {
    return this.bucket(providerId).snapshot();
  }

  setRpm(providerId: string, rpm: number): void {
    const safe = Math.max(1, rpm);
    this.buckets.set(providerId, new TokenBucket(safe, safe / 60_000));
  }
}
