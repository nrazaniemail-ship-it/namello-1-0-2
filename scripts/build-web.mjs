#!/usr/bin/env node
/*
 * Namello – deterministic web build (npm run build).
 *
 * The app is a single-file runtime (all code is inline in index.html, third-party startup libraries are bundled locally), so
 * there is no module graph for a bundler to process. Copying the files verbatim is faster, cannot
 * rewrite the 1.5 MB inline script or the manifest links, and produces exactly what the GitHub-Pages
 * root deployment serves. (`npm run build:vite` keeps the Vite pipeline available for the TypeScript
 * migration.)  Output: dist/  (Capacitor webDir)
 */
import { cp, mkdir, rm, readFile, stat, readdir } from "node:fs/promises";
import { existsSync } from "node:fs";

const { version, versionCode } = JSON.parse(await readFile("version.json", "utf8"));
await rm("dist", { recursive: true, force: true });
await mkdir("dist", { recursive: true });

// everything in public/ (icons, manifests, sw.js, widget.html, native-bridge.js …) except dev-only extracts
for (const entry of await readdir("public")) {
  if (entry === "index_scripts") continue;
  await cp(`public/${entry}`, `dist/${entry}`, { recursive: true });
}
await cp("index.html", "dist/index.html");
await cp("version.json", "dist/version.json");

// Bundle the exact, matching React runtimes locally so first launch never depends on a CDN.
await mkdir("dist/vendor/react", { recursive: true });
await mkdir("dist/vendor/react-dom", { recursive: true });
await cp("node_modules/react/umd/react.production.min.js", "dist/vendor/react/react.production.min.js");
await cp("node_modules/react-dom/umd/react-dom.production.min.js", "dist/vendor/react-dom/react-dom.production.min.js");

await mkdir("dist/vendor/xlsx", { recursive: true });
await mkdir("dist/vendor/plotly", { recursive: true });
await mkdir("dist/vendor/tailwind", { recursive: true });
await mkdir("dist/vendor/tesseract", { recursive: true });
await mkdir("dist/vendor/fonts/vazirmatn", { recursive: true });
await cp("node_modules/xlsx/dist/xlsx.full.min.js", "dist/vendor/xlsx/xlsx.full.min.js");
await cp("node_modules/plotly.js-dist-min/plotly.min.js", "dist/vendor/plotly/plotly.min.js");
await cp("node_modules/@tailwindcss/browser/dist/index.global.js", "dist/vendor/tailwind/index.global.js");
await cp("node_modules/tesseract.js/dist/tesseract.min.js", "dist/vendor/tesseract/tesseract.min.js");
await cp("node_modules/@fontsource-variable/vazirmatn", "dist/vendor/fonts/vazirmatn", { recursive: true });


const required = ["index.html", "vendor/react/react.production.min.js", "vendor/react-dom/react-dom.production.min.js", "vendor/xlsx/xlsx.full.min.js", "vendor/plotly/plotly.min.js", "vendor/tailwind/index.global.js", "vendor/tesseract/tesseract.min.js", "vendor/fonts/vazirmatn/wght.css", "sw.js", "native-bridge.js", "manifest.json", "ios-install.js", "widget.html", "icon-192.png", "icon-512.png",
  "icon-dashboard-logo.png", "icon-sessions.png", "icon-journal.png", "icon-mt5.jpg", "icon-tradingview.png",
  ...["sat", "sun", "mon", "tue", "wed", "thu", "fri"].map((d) => `icon-day-${d}.jpg`)];
for (const f of required) {
  if (!existsSync(`dist/${f}`) || (await stat(`dist/${f}`)).size === 0) throw new Error(`dist/${f} is missing or empty`);
}
const html = await readFile("dist/index.html", "utf8");
// Catch malformed inline navigation metadata before producing an Android/PWA bundle.
if (/const meta\s*=\s*\{\s*,/.test(html)) {
  throw new Error("Malformed navigation metadata in index.html: an object literal starts with an empty property.");
}
if (!html.includes(`<title>Namello ${version}</title>`)) throw new Error("dist/index.html title does not match version.json");
if (!html.includes("./native-bridge.js")) throw new Error("dist/index.html does not load native-bridge.js");

const remoteStartupAssets = html.match(/<(?:script|link)[^>]*(?:src|href)[ ]*=[ ]*["']https?:.{2}/gi) || [];
if (remoteStartupAssets.length) throw new Error("Startup scripts/stylesheets must be local; found a remote asset in index.html <head>");
for (const asset of ["./vendor/xlsx/xlsx.full.min.js", "./vendor/plotly/plotly.min.js", "./vendor/tailwind/index.global.js", "./vendor/fonts/vazirmatn/wght.css"]) {
  if (!html.includes(asset)) throw new Error(`dist/index.html does not reference local startup asset: ${asset}`);
}

console.log(`Web build OK: Namello ${version} (versionCode ${versionCode}) -> dist/`);
