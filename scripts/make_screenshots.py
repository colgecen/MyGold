#!/usr/bin/env python3
"""Render MyGold's real web UI into framed SVG screenshots under docs/img/."""

from __future__ import annotations

import base64
import html
import os
import signal
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "img"
WEB_URL = "http://localhost:5173"
API_URL = "http://127.0.0.1:3001/api/health"
WIDTH = 1200
HEIGHT = 800
TITLEBAR = 40
RADIUS = 10

CAPTURE = r"""
import { chromium } from "playwright";

const base = process.env.MYGOLD_CAPTURE_URL;
const out = process.env.MYGOLD_CAPTURE_DIR;

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1200, height: 800 },
  deviceScaleFactor: 1,
  locale: "en-US",
  timezoneId: "Europe/Istanbul",
  colorScheme: "dark",
  reducedMotion: "reduce",
});
const page = await context.newPage();

await page.addInitScript(() => {
  try {
    localStorage.setItem(
      "mygold.settings.v1",
      JSON.stringify({
        version: 1,
        theme: "pink",
        locale: "en",
        currency: "USD",
        localStorageEnabled: true,
        watchlist: ["GRAM_ALTIN", "ONS_ALTIN", "GUMUS", "USD_TRY"],
        alarms: [],
      }),
    );
  } catch {}
  if (document.documentElement) document.documentElement.lang = "en";
});

async function open(path, heading, ready) {
  await page.goto(base + path, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: heading, level: 1 }).waitFor({ timeout: 60000 });
  if (ready) await ready();
  await page.waitForTimeout(800);
}

await open("/", "Market", async () => {
  await page.waitForFunction(
    () => document.querySelectorAll("table tbody tr").length >= 10,
    null,
    { timeout: 60000 },
  );
  await page.waitForFunction(
    () => document.body.innerText.includes("DEMO"),
    null,
    { timeout: 60000 },
  );
});
await page.screenshot({ path: out + "/market.png", animations: "disabled" });

await open("/diamond", "Diamond Calculator", async () => {
  await page.getByText("Estimated value", { exact: true }).waitFor({ timeout: 60000 });
  await page.waitForFunction(
    () => !document.body.innerText.includes("Calculating"),
    null,
    { timeout: 60000 },
  );
});
await page.screenshot({ path: out + "/diamond.png", animations: "disabled" });

await browser.close();
"""


def http_ok(url: str) -> bool:
    try:
        with urllib.request.urlopen(url, timeout=2) as response:
            return 200 <= response.status < 400
    except Exception:
        return False


def wait_for(url: str, seconds: int = 120) -> None:
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        if http_ok(url):
            return
        time.sleep(0.5)
    raise SystemExit(f"Timed out waiting for {url}")


def ensure_servers() -> list[subprocess.Popen[bytes]]:
    started: list[subprocess.Popen[bytes]] = []
    env = {**os.environ, "DATA_MODE": "mock", "LOG_LEVEL": "warn"}
    shared = ROOT / "packages" / "shared" / "dist" / "index.js"
    if not shared.exists():
        subprocess.run(
            ["npm", "run", "build", "-w", "@mygold/shared"],
            cwd=ROOT,
            check=True,
        )
    if not http_ok(API_URL):
        started.append(
            subprocess.Popen(
                ["npm", "run", "dev", "-w", "@mygold/api"],
                cwd=ROOT,
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True,
            )
        )
    if not http_ok(WEB_URL):
        started.append(
            subprocess.Popen(
                ["npm", "run", "dev", "-w", "@mygold/web", "--", "--strictPort"],
                cwd=ROOT,
                env=env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True,
            )
        )
    if started:
        wait_for(API_URL)
        wait_for(WEB_URL)
    return started


def stop_servers(processes: list[subprocess.Popen[bytes]]) -> None:
    for process in processes:
        if process.poll() is None:
            os.killpg(process.pid, signal.SIGTERM)
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                os.killpg(process.pid, signal.SIGKILL)


def capture(directory: Path) -> None:
    env = {
        **os.environ,
        "MYGOLD_CAPTURE_URL": WEB_URL,
        "MYGOLD_CAPTURE_DIR": str(directory),
    }
    subprocess.run(
        ["node", "--input-type=module", "-e", CAPTURE],
        cwd=ROOT,
        env=env,
        check=True,
    )


def frame(png: bytes, title: str) -> str:
    encoded = base64.b64encode(png).decode("ascii")
    total = HEIGHT + TITLEBAR
    name = html.escape(title, quote=True)
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{total}" viewBox="0 0 {WIDTH} {total}">
  <defs>
    <clipPath id="window">
      <rect x="0" y="0" width="{WIDTH}" height="{total}" rx="{RADIUS}" ry="{RADIUS}"/>
    </clipPath>
  </defs>
  <g clip-path="url(#window)">
    <rect x="0" y="0" width="{WIDTH}" height="{total}" fill="#1c1c1e"/>
    <image x="0" y="{TITLEBAR}" width="{WIDTH}" height="{HEIGHT}" href="data:image/png;base64,{encoded}"/>
    <rect x="0" y="0" width="{WIDTH}" height="{TITLEBAR}" fill="#2d2d30"/>
    <line x1="0" y1="{TITLEBAR - 0.5}" x2="{WIDTH}" y2="{TITLEBAR - 0.5}" stroke="#3a3a3c" stroke-width="1"/>
    <circle cx="22" cy="20" r="6" fill="#ff5f57"/>
    <circle cx="46" cy="20" r="6" fill="#febc2e"/>
    <circle cx="70" cy="20" r="6" fill="#28c840"/>
    <text x="{WIDTH // 2}" y="25" text-anchor="middle" fill="#f2f2f7" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" font-size="13">{name}</text>
  </g>
  <rect x="0.5" y="0.5" width="{WIDTH - 1}" height="{total - 1}" rx="{RADIUS}" ry="{RADIUS}" fill="none" stroke="#48484a" stroke-width="1"/>
</svg>
"""


def main() -> None:
    if not (ROOT / "node_modules" / "playwright").exists():
        raise SystemExit("Playwright is missing. Run: npm install && npx playwright install chromium")
    OUT.mkdir(parents=True, exist_ok=True)
    servers = ensure_servers()
    try:
        with tempfile.TemporaryDirectory(prefix="mygold-shots-") as temporary:
            directory = Path(temporary)
            capture(directory)
            shots = [
                ("market.png", "MyGold - Market", "market.svg"),
                ("diamond.png", "MyGold - Diamond calculator", "diamond.svg"),
            ]
            for png_name, title, svg_name in shots:
                png = (directory / png_name).read_bytes()
                (OUT / svg_name).write_text(frame(png, title), encoding="utf-8")
                print(f"wrote {OUT / svg_name}")
    finally:
        stop_servers(servers)


if __name__ == "__main__":
    sys.exit(main())
