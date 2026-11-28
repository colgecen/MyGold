export class ProviderError extends Error {
  readonly providerId: string;
  readonly retryable: boolean;
  readonly statusCode: number | null;

  constructor(
    providerId: string,
    message: string,
    options: { retryable?: boolean; statusCode?: number | null; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = "ProviderError";
    this.providerId = providerId;
    this.retryable = options.retryable ?? true;
    this.statusCode = options.statusCode ?? null;
  }
}

export class ConfigurationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ConfigurationError";
  }
}

export class RateLimitError extends Error {
  readonly retryAfterMs: number;

  constructor(message: string, retryAfterMs: number) {
    super(message);
    this.name = "RateLimitError";
    this.retryAfterMs = retryAfterMs;
  }
}
