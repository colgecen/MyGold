import type { FastifyInstance } from "fastify";
import {
  diamondReferenceSchema,
  providerIdSchema,
  providerKeySchema,
  providerTestSchema,
  type DiamondReference,
  type ProviderId,
} from "@mygold/shared";
import { secretVault } from "../lib/secrets.js";
import { providerRegistry } from "../providers/registry.js";
import { diamondService } from "../services/diamond.js";
import { requireAdmin } from "./admin-auth.js";

const KEY_PROVIDERS: ProviderId[] = ["twelvedata", "goldapi", "metalsapi"];

function parseProviderId(raw: string | undefined): ProviderId | null {
  const parsed = providerIdSchema.safeParse(raw);
  if (!parsed.success) return null;
  return parsed.data;
}

function adminProvider(providerId: ProviderId) {
  return providerRegistry.adminSnapshot().find((provider) => provider.providerId === providerId);
}

export async function adminRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/admin/providers", { preHandler: requireAdmin }, async () => {
    return { providers: providerRegistry.adminSnapshot() };
  });

  app.post("/api/admin/providers/refresh", { preHandler: requireAdmin }, async () => {
    providerRegistry.refreshAll();
    return { refreshed: true, providers: providerRegistry.adminSnapshot() };
  });

  app.put<{ Params: { id: string } }>(
    "/api/admin/providers/:id/key",
    { preHandler: requireAdmin },
    async (request, reply) => {
      const providerId = parseProviderId(request.params.id);
      if (!providerId || !KEY_PROVIDERS.includes(providerId)) {
        await reply.code(400).send({
          error: "bad_request",
          message: "Provider does not accept an API key.",
        });
        return;
      }
      const parsed = providerKeySchema.safeParse(request.body);
      if (!parsed.success) {
        await reply.code(400).send({
          error: "bad_request",
          message: "API key must be between 8 and 512 characters.",
        });
        return;
      }
      const source = await secretVault.set(providerId, parsed.data.apiKey, parsed.data.remember);
      providerRegistry.refreshProvider(providerId);
      return {
        source,
        provider: adminProvider(providerId) ?? null,
      };
    },
  );

  app.delete<{ Params: { id: string } }>(
    "/api/admin/providers/:id/key",
    { preHandler: requireAdmin },
    async (request, reply) => {
      const providerId = parseProviderId(request.params.id);
      if (!providerId || !KEY_PROVIDERS.includes(providerId)) {
        await reply.code(400).send({
          error: "bad_request",
          message: "Provider does not accept an API key.",
        });
        return;
      }
      await secretVault.remove(providerId);
      providerRegistry.refreshProvider(providerId);
      return {
        removed: true,
        provider: adminProvider(providerId) ?? null,
      };
    },
  );

  app.post<{ Params: { id: string } }>(
    "/api/admin/providers/:id/test",
    { preHandler: requireAdmin },
    async (request, reply) => {
      const providerId = parseProviderId(request.params.id);
      if (!providerId) {
        await reply.code(400).send({ error: "bad_request", message: "Unknown provider." });
        return;
      }
      const parsed = providerTestSchema.safeParse(request.body ?? {});
      if (!parsed.success) {
        await reply.code(400).send({
          error: "bad_request",
          message: "Test key must be between 8 and 512 characters.",
        });
        return;
      }
      const result = await providerRegistry.testProvider(providerId, parsed.data.apiKey);
      return {
        ...result,
        provider: adminProvider(providerId) ?? null,
      };
    },
  );

  app.put("/api/admin/diamond-reference", { preHandler: requireAdmin }, async (request, reply) => {
    const parsed = diamondReferenceSchema.safeParse(request.body);
    if (!parsed.success) {
      await reply.code(400).send({
        error: "bad_request",
        message: "Diamond reference failed validation.",
        details: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }
    const reference = await diamondService.save(parsed.data as unknown as DiamondReference);
    return { reference };
  });
}
