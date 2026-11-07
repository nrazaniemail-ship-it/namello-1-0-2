#!/usr/bin/env node
/**
 * Verifies that every parser-blocking startup script and stylesheet is packaged
 * in dist/. This is a build-time offline-startup check; it does not test device
 * WebView behavior, which still requires an airplane-mode installation test.
 */
import { existsSync, statSync, readFileSync } from "node:fs";
import path from "node:path";

const dist = path.resolve("dist");
const htmlPath = path.join(dist, "index.html");
if (!existsSync(htmlPath) || statSync(htmlPath).size === 0) {
  throw new Error("dist/index.html is missing or empty. Run npm run build first.");
}
const html = readFileSync(htmlPath, "utf8");
const failures = [];

function checkLocalAsset(raw, kind) {
  const value = String(raw || "").trim();
  if (!value || value.startsWith("data:") || value.startsWith("#")) return;
  if (/^https?:\/\//i.test(value)) {
    failures.push(`External startup ${kind} is not allowed: ${value}`);
    return;
  }
  const clean = value.split(/[?#]/, 1)[0];
  const relative = decodeURIComponent(clean).replace(/^\.\//, "").replace(/^\/+/, "");
  const target = path.resolve(dist, relative);
  if (target !== dist && !target.startsWith(dist + path.sep)) {
    failures.push(`Startup asset escapes dist/: ${value}`);
    return;
  }
  if (!existsSync(target) || !statSync(target).isFile() || statSync(target).size === 0) {
    failures.push(`Packaged startup asset is missing or empty: ${value}`);
  }
}

for (const match of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)) {
  checkLocalAsset(match[1], "script");
}
for (const match of html.matchAll(/<link\b([^>]*)>/gi)) {
  const attrs = match[1];
  if (!/\brel\s*=\s*["'][^"']*stylesheet[^"']*["']/i.test(attrs)) continue;
  const href = attrs.match(/\bhref\s*=\s*["']([^"']+)["']/i);
  if (href) checkLocalAsset(href[1], "stylesheet");
}

const startupHead = html.slice(0, html.indexOf("</head>") + 7);
if (/@import\s+(?:url\()?\s*["']?https?:\/\//i.test(startupHead)) {
  failures.push("Remote CSS @import found in index.html head; it can block first render offline.");
}

const required = [
  "./vendor/react/react.production.min.js",
  "./vendor/react-dom/react-dom.production.min.js",
  "./vendor/xlsx/xlsx.full.min.js",
  "./vendor/plotly/plotly.min.js",
  "./vendor/tailwind/index.global.js",
  "./vendor/fonts/vazirmatn/wght.css",
  "./native-bridge.js"
];
for (const asset of required) {
  if (!html.includes(asset)) failures.push(`index.html does not reference required local startup asset: ${asset}`);
}
const reactAt = html.indexOf('<script src="./vendor/react/react.production.min.js"');
const reactDomAt = html.indexOf('<script src="./vendor/react-dom/react-dom.production.min.js"');
if (reactAt < 0 || reactDomAt <= reactAt) failures.push("React must load locally before ReactDOM.");

if (failures.length) {
  console.error("OFFLINE STARTUP VERIFICATION FAILED:");
  for (const failure of failures) console.error(" - " + failure);
  process.exit(1);
}
console.log("Offline startup packaging verified: startup scripts/stylesheets and required libraries are local in dist/.");
