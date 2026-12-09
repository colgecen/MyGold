import { execFileSync, spawnSync } from "node:child_process";
import { chmod, cp, mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const desktopRoot = path.resolve(here, "..");
const repoRoot = path.resolve(desktopRoot, "../..");
const buildDir = path.join(desktopRoot, "build");
const distDir = path.join(desktopRoot, "dist");

function argValue(name, fallback) {
  const index = process.argv.indexOf(name);
  return index !== -1 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const hostArch = process.arch === "arm64" ? "aarch64" : "x86_64";
const arch = argValue("--arch", hostArch);
const bundleOnly = process.argv.includes("bundle-only") || process.argv.includes("--bundle-only");
const skipBuild = process.argv.includes("--skip-build");
const pkg = JSON.parse(await readFile(path.join(desktopRoot, "package.json"), "utf8"));
const version = argValue("--version", pkg.version);
const appDir = path.resolve(argValue("--appdir", path.join(buildDir, "AppDir")));
const output = path.resolve(
  argValue("--out", path.join(distDir, `MyGold-${version}-${arch}.AppImage`)),
);

function step(label) {
  process.stdout.write(`\n▸ ${label}\n`);
}

function run(command, args, options = {}) {
  execFileSync(command, args, {
    stdio: "inherit",
    cwd: options.cwd ?? repoRoot,
    env: { ...process.env, ...options.env },
  });
}

async function electronVersion() {
  const binary = require("electron");
  return JSON.parse(
    await readFile(path.join(path.dirname(path.dirname(binary)), "package.json"), "utf8"),
  ).version;
}

async function download(url, dest) {
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`);
  await writeFile(dest, Buffer.from(await response.arrayBuffer()));
}

function unzip(zip, dest) {
  const result = spawnSync("unzip", ["-q", zip, "-d", dest], { stdio: "inherit" });
  if (result.status !== 0) {
    run("python3", ["-m", "zipfile", "-e", zip, dest]);
  }
}

async function electronDist(targetArch) {
  const local = (() => {
    try {
      const binary = require("electron");
      const dir = path.dirname(binary);
      return existsSync(path.join(dir, "electron")) ? dir : null;
    } catch {
      return null;
    }
  })();

  if (targetArch === hostArch && local) return local;

  const electronArch = targetArch === "aarch64" ? "arm64" : "x64";
  const versionNumber = await electronVersion();
  const cache = path.join(buildDir, ".cache", `electron-v${versionNumber}-linux-${targetArch}`);
  if (existsSync(path.join(cache, "electron"))) return cache;

  step(`Downloading Electron ${versionNumber} for ${targetArch}`);
  await rm(cache, { recursive: true, force: true });
  await mkdir(path.dirname(cache), { recursive: true });
  const zip = `${cache}.zip`;
  await download(
    `https://github.com/electron/electron/releases/download/v${versionNumber}/electron-v${versionNumber}-linux-${electronArch}.zip`,
    zip,
  );
  unzip(zip, cache);
  await rm(zip, { force: true });
  if (!existsSync(path.join(cache, "electron"))) {
    throw new Error(`Electron archive did not contain a binary: ${cache}`);
  }
  return cache;
}

if (!skipBuild) {
  step("Building the shared package, the API and the web client");
  run("npm", ["run", "build"]);
}

step("Bundling the API into the desktop entry");
await mkdir(buildDir, { recursive: true });
run("npx", [
  "esbuild",
  path.join(desktopRoot, "src/server-entry.mjs"),
  "--bundle",
  "--platform=node",
  "--format=cjs",
  "--target=node22",
  "--minify",
  `--outfile=${path.join(buildDir, "server.cjs")}`,
  "--log-level=warning",
]);

step(`Assembling the application directory (${arch})`);
await rm(appDir, { recursive: true, force: true });
await mkdir(appDir, { recursive: true });

const electron = await electronDist(arch);
await cp(electron, appDir, { recursive: true, dereference: true });
await rm(path.join(appDir, "resources/default_app.asar"), { force: true });

const appResource = path.join(appDir, "resources/app");
await mkdir(appResource, { recursive: true });
await cp(path.join(buildDir, "server.cjs"), path.join(appResource, "server.cjs"));
await cp(path.join(desktopRoot, "main.cjs"), path.join(appResource, "main.cjs"));
await cp(path.join(desktopRoot, "splash.html"), path.join(appResource, "splash.html"));
await cp(path.join(repoRoot, "assets/icon.png"), path.join(appResource, "icon.png"));
await cp(path.join(repoRoot, "apps/web/dist"), path.join(appResource, "web"), { recursive: true });
await mkdir(path.join(appResource, "data"), { recursive: true });
await cp(
  path.join(repoRoot, "apps/api/data/diamond-reference.json"),
  path.join(appResource, "data/diamond-reference.json"),
);
await writeFile(
  path.join(appResource, "package.json"),
  JSON.stringify(
    {
      name: "mygold",
      productName: "MyGold",
      version,
      license: "MIT",
      description: "Precious metals and gemstone price terminal",
      main: "main.cjs",
    },
    null,
    2,
  ),
);

await cp(path.join(repoRoot, "assets/icon.png"), path.join(appDir, "mygold.png"));
await cp(path.join(repoRoot, "assets/icon.png"), path.join(appDir, ".DirIcon"));

const launcher = `#!/bin/sh
# MyGold AppImage launcher.
HERE="$(dirname "$(readlink -f "$0")")"
export ELECTRON_OZONE_PLATFORM_HINT="\${ELECTRON_OZONE_PLATFORM_HINT:-auto}"
exec "$HERE/electron" "$@"
`;
await writeFile(path.join(appDir, "AppRun"), launcher);
await chmod(path.join(appDir, "AppRun"), 0o755);

const portable = `#!/bin/sh
# MyGold portable launcher.
HERE="$(dirname "$(readlink -f "$0")")"
exec "$HERE/AppRun" "$@"
`;
await writeFile(path.join(appDir, "mygold"), portable);
await chmod(path.join(appDir, "mygold"), 0o755);

await writeFile(
  path.join(appDir, "mygold.desktop"),
  `[Desktop Entry]
Type=Application
Name=MyGold
Comment=Precious metals and gemstone price terminal
Exec=mygold
Icon=mygold
Terminal=false
Categories=Office;Finance;
StartupWMClass=MyGold
X-AppImage-Name=MyGold
X-AppImage-Version=${version}
`,
);

if (bundleOnly) {
  process.stdout.write(`\nAppDir ready: ${appDir}\n`);
  process.exit(0);
}

step("Packing the AppImage");
await mkdir(distDir, { recursive: true });
await rm(output, { force: true });
run("appimagetool", ["--no-appstream", appDir, output], {
  env: { ARCH: arch, VERSION: version },
});
await chmod(output, 0o755);

const info = await stat(output);
process.stdout.write(`\nAppImage: ${output} (${(info.size / 1024 / 1024).toFixed(1)} MB)\n`);
