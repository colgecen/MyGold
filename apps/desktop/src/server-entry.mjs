// Bundled entry for the desktop build. esbuild inlines the API, the shared
// package and their dependencies into a single CommonJS file that Electron's
// main process can require without a node_modules tree next to it.
export { buildApp } from "../../api/src/app.ts";
export { config } from "../../api/src/config.ts";
export { marketEngine } from "../../api/src/services/market.ts";
