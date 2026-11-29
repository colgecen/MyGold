import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { _electron as electron } from "playwright";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const desktopRoot = path.resolve(here, "..");
const appDir = path.join(desktopRoot, "build", "AppDir", "resources", "app");
const electronBinary = require("electron");

const target = process.env.MYGOLD_DESKTOP_TARGET ?? appDir;
const shotDir = process.env.MYGOLD_SHOT_DIR ?? "/tmp/opencode";

const electronApp = await electron.launch({
  executablePath: electronBinary,
  args: target === appDir ? [appDir] : [target, "--no-sandbox"],
  env: {
    ...process.env,
    DATA_MODE: process.env.DATA_MODE ?? "mock",
    MYGOLD_DISABLE_GPU: "1",
  },
  timeout: 60_000,
});

const page = await electronApp.firstWindow({ timeout: 60_000 });
const problems = [];
page.on("console", (message) => {
  if (message.type() === "error" && !message.text().includes("401")) problems.push(message.text());
});
page.on("pageerror", (error) => problems.push(error.message));

await page.waitForSelector("nav, [role=navigation]", { timeout: 60_000 });
await page.waitForTimeout(2500);

const title = await page.title();
const url = page.url();
const health = await page.evaluate(async () => {
  const response = await fetch("/api/health");
  return { status: response.status, body: await response.json() };
});

await page.screenshot({ path: path.join(shotDir, "desktop-market.png") });

await page
  .getByRole("button", { name: /Ayarlar|Settings/ })
  .first()
  .click();
await page.waitForTimeout(1500);
await page.screenshot({ path: path.join(shotDir, "desktop-settings.png"), fullPage: true });

const body = await page.locator("body").innerText();
const checks = {
  title,
  origin: url.replace(/\/$/, ""),
  health: `${health.status} ${health.body.status}/${health.body.mode}`,
  hasDisclaimer: /yatırım tavsiyesi değildir|not investment advice/i.test(body),
  hasDemo: /DEMO/.test(body),
  hasSettings: /Sağlayıcı|Provider/i.test(body),
  problems,
};

await electronApp.close();
console.log(JSON.stringify(checks, null, 2));
if (problems.length > 0) process.exit(1);
