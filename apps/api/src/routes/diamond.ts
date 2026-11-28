import type { FastifyInstance } from "fastify";
import {
  diamondInputSchema,
  type DiamondInput,
} from "@mygold/shared";
import { marketEngine } from "../services/market.js";
import { diamondService } from "../services/diamond.js";

export async function diamondRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/diamond/reference", async () => {
    const reference = await diamondService.load();
    return reference;
  });

  app.post("/api/diamond/estimate", async (request, reply) => {
    const parsed = diamondInputSchema.safeParse(request.body);
    if (!parsed.success) {
      await reply.code(400).send({
        error: "bad_request",
        message: "Invalid diamond input.",
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }
    const quote = marketEngine.getQuote("USD_TRY");
    const usdTry = quote?.priceTry ?? null;
    try {
      return await diamondService.estimate(parsed.data as DiamondInput, usdTry);
    } catch (error) {
      await reply.code(422).send({
        error: "estimate_failed",
        message: error instanceof Error ? error.message : "Diamond estimate failed.",
      });
      return;
    }
  });
}
