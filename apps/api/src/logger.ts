import pino from "pino";
import { config } from "./config.js";

export const logger = pino({
  level: config.logLevel,
  base: { app: "mygold-api" },
  redact: {
    paths: [
      "apiKey",
      "api_key",
      "key",
      "*.apiKey",
      "*.api_key",
      "req.headers['x-admin-token']",
      "req.headers.authorization",
    ],
    censor: "[redacted]",
  },
  timestamp: pino.stdTimeFunctions.isoTime,
});

export type Logger = typeof logger;
