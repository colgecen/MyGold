const { app, BrowserWindow, Menu, dialog, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");
const net = require("node:net");

// Everything the app needs ships next to this file inside resources/app. When
// run straight from the repository the assets still live in their workspaces,
// so the same entry point works for `npm start` and for the packaged build.
const APP_DIR = __dirname;
const REPO_ROOT = path.resolve(APP_DIR, "../..");

function resolveAsset(name, ...fallbacks) {
  const candidates = [
    path.join(APP_DIR, name),
    ...fallbacks.map((item) => path.resolve(REPO_ROOT, item)),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return candidates[0];
}

const WEB_DIR = resolveAsset("web", "apps/web/dist");
const DATA_DIR = path.dirname(
  resolveAsset("data/diamond-reference.json", "apps/api/data/diamond-reference.json"),
);
const ICON_PATH = resolveAsset("icon.png");
const SERVER_PATH = resolveAsset("server.cjs", "apps/desktop/build/server.cjs");

let mainWindow = null;
let serverApp = null;
let marketEngine = null;
let origin = null;

function log(...args) {
  console.log("[mygold]", ...args);
}

function probePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port = typeof address === "object" && address ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

async function startServer() {
  const secretsDir = app.getPath("userData");
  process.env.NODE_ENV = "production";
  process.env.HOST = "127.0.0.1";
  process.env.DATA_MODE ??= "auto";
  process.env.LOG_LEVEL ??= "info";
  process.env.MYGOLD_STATIC_DIR = WEB_DIR;
  process.env.MYGOLD_SECRETS_PATH = path.join(secretsDir, "secrets.enc");
  process.env.MYGOLD_DIAMOND_REFERENCE = path.join(DATA_DIR, "diamond-reference.json");
  process.env.MYGOLD_DIAMOND_REFERENCE_OVERRIDE = path.join(
    secretsDir,
    "diamond-reference.override.json",
  );

  const api = require(SERVER_PATH);
  serverApp = await api.buildApp();
  marketEngine = api.marketEngine;
  await marketEngine.start();

  // The port is picked at runtime because another copy, or any other local
  // service, may already hold the previous one.
  let lastError = null;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const port = await probePort();
    try {
      await serverApp.listen({ port, host: "127.0.0.1" });
      origin = `http://127.0.0.1:${port}`;
      log(`listening on ${origin}`);
      return origin;
    } catch (error) {
      lastError = error;
      if (error && error.code !== "EADDRINUSE") throw error;
    }
  }
  throw lastError ?? new Error("No free local port available");
}

function isAppUrl(url) {
  return (
    typeof url === "string" &&
    (url.startsWith("file://") || (origin != null && url.startsWith(`${origin}/`)))
  );
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 1024,
    minHeight: 680,
    title: "MyGold",
    backgroundColor: "#0b0710",
    icon: ICON_PATH,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once("ready-to-show", () => mainWindow?.show());
  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  const contents = mainWindow.webContents;
  contents.on("will-navigate", (event, url) => {
    if (isAppUrl(url)) return;
    event.preventDefault();
    if (/^https?:/i.test(url)) void shell.openExternal(url);
  });
  contents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });

  void mainWindow.loadFile(path.join(APP_DIR, "splash.html"));
}

function buildMenu() {
  const template = [
    { role: "editMenu", label: "Edit / Düzen" },
    { role: "viewMenu", label: "View / Görünüm" },
  ];
  if (process.env.MYGOLD_DEVTOOLS === "1") {
    template.push({
      label: "Developer",
      submenu: [{ role: "reload" }, { role: "toggleDevTools" }],
    });
  }
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function shutdown() {
  try {
    if (serverApp) await serverApp.close();
    if (marketEngine) await marketEngine.stop();
  } catch (error) {
    log("shutdown failed", error);
  }
  serverApp = null;
  marketEngine = null;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.commandLine.appendSwitch("ozone-platform-hint", "auto");
  if (process.env.MYGOLD_DISABLE_GPU === "1") app.disableHardwareAcceleration();

  app.whenReady().then(async () => {
    buildMenu();
    createWindow();
    try {
      const url = await startServer();
      await mainWindow?.loadURL(url);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      log("startup failed", message);
      dialog.showErrorBox(
        "MyGold başlatılamadı / MyGold could not start",
        `Yerel veri servisi başlatılamadı.\nThe local data service failed to start.\n\n${message}`,
      );
      await shutdown();
      app.exit(1);
    }
  });

  app.on("window-all-closed", () => {
    app.quit();
  });

  app.on("before-quit", () => {
    void shutdown();
  });
}
