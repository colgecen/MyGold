import type { FastifyInstance } from "fastify";
import {
  getAsset,
  historyQuerySchema,
  isAssetId,
  type AssetId,
  type Currency,
} from "@mygold/shared";
import { marketEngine } from "../services/market.js";
import { historyService } from "../services/history.js";
import { CONVERTER_UNITS, convertGold } from "../services/converter.js";
import { converterQuerySchema } from "@mygold/shared";
import type { Karat } from "@mygold/shared";

function badRequest(
  message: string,
  details?: unknown,
): { error: string; message: string; details?: unknown } {
  return details ? { error: "bad_request", message, details } : { error: "bad_request", message };
}

export async function marketRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/market/snapshot", async () => marketEngine.getSnapshot());

  app.get("/api/providers", async () => {
    return marketEngine.getSnapshot().providers;
  });

  app.get("/api/assets/:id", async (request, reply) => {
    const params = request.params as { id?: string };
    const id = params.id ?? "";
    if (!isAssetId(id)) {
      await reply.code(404).send(badRequest("Unknown asset id."));
      return;
    }
    const quote = marketEngine.getQuote(id) ?? null;
    return { asset: getAsset(id), quote };
  });

  app.get("/api/assets/:id/history", async (request, reply) => {
    const params = request.params as { id?: string };
    const id = params.id ?? "";
    if (!isAssetId(id)) {
      await reply.code(404).send(badRequest("Unknown asset id."));
      return;
    }
    const parsed = historyQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      await reply.code(400).send(
        badRequest(
          "Invalid history query.",
          parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        ),
      );
      return;
    }
    return historyService.getHistory(
      id as AssetId,
      parsed.data.range,
      parsed.data.interval,
      parsed.data.currency as Currency,
    );
  });

  app.get("/api/converter", async (request, reply) => {
    const parsed = converterQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      await reply.code(400).send(
        badRequest(
          "Invalid converter query.",
          parsed.error.issues.map((issue) => ({
            path: issue.path.join("."),
            message: issue.message,
          })),
        ),
      );
      return;
    }
    if (!CONVERTER_UNITS.includes(parsed.data.unit)) {
      await reply.code(400).send(badRequest("Unit must be one of g, oz, kg, tola."));
      return;
    }
    const result = convertGold({
      weight: parsed.data.weight,
      unit: parsed.data.unit,
      karat: parsed.data.karat as Karat,
      currency: parsed.data.currency as Currency,
    });
    if (!result) {
      await reply.code(503).send({
        error: "no_data",
        message: "Gram gold price is not available yet. Try again after the next provider poll.",
      });
      return;
    }
    return result;
  });
}
