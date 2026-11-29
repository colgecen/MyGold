import { execFileSync } from "node:child_process";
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
const appDir = path.join(buildDir, "AppDir");
const distDir = path.join(desktopRoot, "dist");
const bundleOnly = process.argv.includes("bundle-only");

const pkg = JSON.parse(await readFile(path.join(desktopRoot, "package.json"), "utf8"));
const version = pkg.version;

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

async function electronDist() {
  const binary = require("electron");
  const dir = path.dirname(binary);
  if (!existsSync(path.join(dir, "electron"))) {
    throw new Error(
      `Electron binary missing at ${dir}. Run: node node_modules/electron/install.js`,
    );
  }
  return dir;
}

step("Building the shared package, the API and the web client");
run("npm", ["run", "build"]);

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

step("Assembling the application directory");
await rm(appDir, { recursive: true, force: true });
await mkdir(appDir, { recursive: true });

const electron = await electronDist();
await cp(electron, appDir, { recursive: true, dereference: true });
await rm(path.join(appDir, "resources/default_app.asar"), { force: true });

const appResource = path.join(appDir, "resources/app");
await mkdir(appResource, { recursive: true });
await cp(path.join(buildDir, "server.cjs"), path.join(appResource, "server.cjs"));
await cp(path.join(desktopRoot, "main.cjs"), path.join(appResource, "main.cjs"));
await cp(path.join(desktopRoot, "splash.html"), path.join(appResource, "splash.html"));
await cp(path.join(desktopRoot, "icon.png"), path.join(appResource, "icon.png"));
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
      description: "Precious metals and gemstone price terminal",
      main: "main.cjs",
    },
    null,
    2,
  ),
);

await cp(path.join(desktopRoot, "icon.png"), path.join(appDir, "mygold.png"));
await cp(path.join(desktopRoot, "icon.png"), path.join(appDir, ".DirIcon"));

const launcher = `#!/bin/sh
# MyGold AppImage launcher.
HERE="$(dirname "$(readlink -f "$0")")"
export ELECTRON_OZONE_PLATFORM_HINT="\${ELECTRON_OZONE_PLATFORM_HINT:-auto}"
exec "$HERE/electron" "$@"
`;
await writeFile(path.join(appDir, "AppRun"), launcher);
await chmod(path.join(appDir, "AppRun"), 0o755);

await writeFile(
  path.join(appDir, "mygold.desktop"),
  `[Desktop Entry]
Type=Application
Name=MyGold
Comment=Gold, metals and gemstone price terminal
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
const output = path.join(distDir, `MyGold-${version}-x86_64.AppImage`);
await rm(output, { force: true });
run("appimagetool", ["--no-appstream", appDir, output], {
  env: { ARCH: "x86_64", VERSION: version },
});
await chmod(output, 0o755);

const info = await stat(output);
process.stdout.write(`\nAppImage: ${output} (${(info.size / 1024 / 1024).toFixed(1)} MB)\n`);
