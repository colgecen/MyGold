import { buildApp } from "./app.js";
import { config } from "./config.js";
import { logger } from "./logger.js";
import { marketEngine } from "./services/market.js";

const app = await buildApp();

try {
  await marketEngine.start();
  await app.listen({ port: config.port, host: config.host });
  logger.info(
    {
      port: config.port,
      host: config.host,
      mode: marketEngine.getStatus().mode,
      pollIntervalMs: config.pollIntervalMs,
    },
    "MyGold API listening",
  );
} catch (error) {
  logger.fatal({ err: error }, "MyGold API failed to start");
  process.exit(1);
}

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info({ signal }, "Shutting down");
  try {
    await app.close();
    await marketEngine.stop();
    process.exit(0);
  } catch (error) {
    logger.error({ err: error }, "Shutdown failed");
    process.exit(1);
  }
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
