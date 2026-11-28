import type { CircuitState } from "@mygold/shared";

export interface CircuitSnapshot {
  state: CircuitState;
  failures: number;
  openedAt: number | null;
  nextAttemptAt: number | null;
}

export class CircuitBreaker {
  private state: CircuitState = "closed";
  private failures = 0;
  private openedAt: number | null = null;
  private halfOpenInFlight = false;

  constructor(
    private readonly failureThreshold = 3,
    private readonly cooldownMs = 60_000,
  ) {}

  canRequest(now = Date.now()): boolean {
    if (this.state === "closed") return true;
    if (this.state === "open") {
      if (this.openedAt != null && now - this.openedAt >= this.cooldownMs) {
        this.state = "half_open";
        this.halfOpenInFlight = true;
        return true;
      }
      return false;
    }
    if (this.halfOpenInFlight) return false;
    this.halfOpenInFlight = true;
    return true;
  }

  recordSuccess(): void {
    this.state = "closed";
    this.failures = 0;
    this.openedAt = null;
    this.halfOpenInFlight = false;
  }

  recordFailure(now = Date.now()): void {
    this.failures += 1;
    this.halfOpenInFlight = false;
    if (this.state === "half_open" || this.failures >= this.failureThreshold) {
      this.state = "open";
      this.openedAt = now;
    }
  }

  snapshot(_now = Date.now()): CircuitSnapshot {
    return {
      state: this.state,
      failures: this.failures,
      openedAt: this.openedAt,
      nextAttemptAt:
        this.state === "open" && this.openedAt != null
          ? this.openedAt + this.cooldownMs
          : null,
    };
  }

  reset(): void {
    this.state = "closed";
    this.failures = 0;
    this.openedAt = null;
    this.halfOpenInFlight = false;
  }

  get currentState(): CircuitState {
    return this.state;
  }

  get retryAt(): number | null {
    return this.state === "open" && this.openedAt != null
      ? this.openedAt + this.cooldownMs
      : null;
  }

  get now(): number {
    return Date.now();
  }
}
