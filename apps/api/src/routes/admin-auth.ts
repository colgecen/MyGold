import { timingSafeEqual } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";
import { config } from "../config.js";

const LOOPBACK = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export async function requireAdmin(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  if (config.adminToken) {
    const raw = request.headers["x-admin-token"];
    const provided = Array.isArray(raw) ? raw[0] : raw;
    if (!provided || !safeEqual(provided, config.adminToken)) {
      await reply.code(401).send({
        error: "unauthorized",
        message: "A valid x-admin-token header is required.",
      });
      return;
    }
    return;
  }
  if (LOOPBACK.has(request.ip)) return;
  await reply.code(403).send({
    error: "admin_local_only",
    message:
      "Provider key management is limited to loopback clients. Set MYGOLD_ADMIN_TOKEN to manage keys remotely.",
  });
}
