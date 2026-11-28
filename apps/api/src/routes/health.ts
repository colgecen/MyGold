import type { FastifyInstance } from "fastify";
import { providerRegistry } from "../providers/registry.js";
import { marketEngine } from "../services/market.js";

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/health", async (_request, reply) => {
    const status = marketEngine.getStatus();
    const providers = providerRegistry.healthSnapshot().map((provider) => ({
      providerId: provider.providerId,
      status: provider.status,
      circuitState: provider.circuitState,
      configured: provider.configured,
      lastSuccessAt: provider.lastSuccessAt,
      lastErrorAt: provider.lastErrorAt,
      latencyMs: provider.latencyMs,
    }));
    const degraded =
      !status.running ||
      status.lastPollError != null ||
      status.lastPollAt == null ||
      providers.some((provider) => provider.status === "down");
    if (!status.running) {
      await reply.code(503).send({
        status: "down",
        mode: status.mode,
        uptimeMs: status.uptimeMs,
        lastPollAt: status.lastPollAt,
        lastPollError: status.lastPollError,
        pollCount: status.pollCount,
        providers,
      });
      return;
    }
    return {
      status: degraded ? "degraded" : "ok",
      mode: status.mode,
      uptimeMs: status.uptimeMs,
      lastPollAt: status.lastPollAt,
      lastPollError: status.lastPollError,
      pollCount: status.pollCount,
      providers,
    };
  });
}
