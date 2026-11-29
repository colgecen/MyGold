import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import websocket from "@fastify/websocket";
import fastifyStatic from "@fastify/static";
import { ZodError } from "zod";
import { config } from "./config.js";
import { logger } from "./logger.js";
import { ConfigurationError, ProviderError } from "./lib/errors.js";
import { adminRoutes } from "./routes/admin.js";
import { diamondRoutes } from "./routes/diamond.js";
import { healthRoutes } from "./routes/health.js";
import { marketRoutes } from "./routes/market.js";
import { wsRoutes } from "./routes/ws.js";

function sanitizeMessage(message: string): string {
  return message
    .replace(/([?&](?:apikey|access_key|api_key|token)=)[^&\s]+/gi, "$1[redacted]")
    .replace(/\b[A-Za-z0-9_-]{40,}\b/g, "[redacted]");
}

export interface BuildAppOptions {
  /** Overrides MYGOLD_STATIC_DIR so tests and embedders can serve a bundle. */
  staticDir?: string | null;
}

export async function buildApp(options: BuildAppOptions = {}) {
  const staticDir = options.staticDir ?? config.staticDir;
  const app = Fastify({
    loggerInstance: logger,
    trustProxy: config.trustProxy,
    bodyLimit: 256 * 1024,
    disableRequestLogging: config.isProduction,
  });

  await app.register(helmet, {
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" },
  });

  await app.register(cors, {
    origin: (origin, callback) => {
      if (!origin || config.corsOrigins.includes("*") || config.corsOrigins.includes(origin)) {
        callback(null, true);
        return;
      }
      // Withhold the CORS headers instead of failing the request. Browsers send
      // an Origin header on same-origin POSTs too, so a deployment reached via
      // an unlisted host must not turn every write into a 500.
      callback(null, false);
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    maxAge: 600,
  });

  await app.register(rateLimit, {
    max: 240,
    timeWindow: "1 minute",
    errorResponseBuilder: () => ({
      error: "rate_limited",
      message: "Too many requests. Slow down.",
    }),
  });

  await app.register(websocket, {
    options: { maxPayload: 64 * 1024 },
  });

  app.addHook("onSend", async (_request, reply, payload) => {
    reply.header("cache-control", "no-store, max-age=0");
    reply.header("x-content-type-options", "nosniff");
    return payload;
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ZodError) {
      void reply.code(400).send({
        error: "bad_request",
        message: "Request validation failed.",
        details: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }
    if (error instanceof ConfigurationError) {
      void reply.code(400).send({
        error: "configuration_error",
        message: sanitizeMessage(error.message),
      });
      return;
    }
    if (error instanceof ProviderError) {
      void reply.code(502).send({
        error: "provider_error",
        providerId: error.providerId,
        message: sanitizeMessage(error.message),
      });
      return;
    }
    const statusCode =
      typeof (error as { statusCode?: unknown }).statusCode === "number" &&
      (error as { statusCode: number }).statusCode >= 400 &&
      (error as { statusCode: number }).statusCode < 600
        ? (error as { statusCode: number }).statusCode
        : 500;
    if (statusCode >= 500) {
      logger.error(
        { err: error, method: request.method, url: request.url, statusCode },
        "Unhandled request error",
      );
    }
    const message = error instanceof Error ? error.message : "Request failed.";
    void reply.code(statusCode).send({
      error: statusCode >= 500 ? "internal_error" : "request_error",
      message: statusCode >= 500 ? "Unexpected server error." : sanitizeMessage(message),
    });
  });

  if (staticDir) {
    await app.register(fastifyStatic, {
      root: staticDir,
      prefix: "/",
      index: ["index.html"],
      wildcard: false,
    });
  }

  app.setNotFoundHandler((request, reply) => {
    // Single-page client fallback: only for document navigations, never for
    // API or WebSocket paths.
    if (
      staticDir &&
      request.method === "GET" &&
      !request.url.startsWith("/api/") &&
      !request.url.startsWith("/ws") &&
      (request.headers.accept ?? "").includes("text/html")
    ) {
      void reply.type("text/html").sendFile("index.html");
      return;
    }
    void reply.code(404).send({
      error: "not_found",
      message: `No route for ${request.method} ${request.url}`,
    });
  });

  if (!staticDir) {
    app.get("/", async () => ({
      name: "MyGold API",
      version: "0.1.0",
      mode: config.dataMode,
      health: "/api/health",
      snapshot: "/api/market/snapshot",
    }));
  }

  await app.register(healthRoutes);
  await app.register(marketRoutes);
  await app.register(diamondRoutes);
  await app.register(adminRoutes);
  await app.register(wsRoutes);

  return app;
}
