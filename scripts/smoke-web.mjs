import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { chromium, webkit } from "playwright";

const root = path.resolve("dist");
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".webp": "image/webp"
};

const server = http.createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    const file = path.resolve(root, "." + pathname);
    if (!file.startsWith(root + path.sep) && file !== root && file !== path.join(root, "index.html")) {
      res.writeHead(403).end("Forbidden"); return;
    }
    let target = file;
    try { if ((await stat(target)).isDirectory()) target = path.join(target, "index.html"); }
    catch { if (!path.extname(pathname)) target = path.join(root, "index.html"); }
    const body = await readFile(target);
    res.writeHead(200, { "content-type": mime[path.extname(target)] || "application/octet-stream", "cache-control": "no-store" });
    res.end(body);
  } catch {
    res.writeHead(404).end("Not found");
  }
});

await new Promise(resolve => server.listen(4173, "127.0.0.1", resolve));
let browser;
try {
  const engine = process.env.WEB_BROWSER === "webkit" ? webkit : chromium;
  browser = await engine.launch({ headless: true, ...(engine === chromium ? { args: ["--no-sandbox", "--disable-dev-shm-usage"] } : {}) });
  const page = await browser.newPage();
  const pageErrors = [];
  const failedRequests = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("requestfailed", request => failedRequests.push({ url: request.url(), error: request.failure()?.errorText }));
  const response = await page.goto("http://127.0.0.1:4173/", { waitUntil: "domcontentloaded", timeout: 30000 });
  if (!response?.ok()) throw new Error(`HTTP load failed: ${response?.status()}`);
  await page.waitForFunction(() => window.__namelloMounted === true || document.querySelector("#boot-error")?.style.display === "block", { timeout: 45000 });
  const result = await page.evaluate(() => ({
    title: document.title,
    mounted: window.__namelloMounted === true,
    rootChildren: document.querySelector("#root")?.children.length || 0,
    bootError: document.querySelector("#boot-error")?.innerText || "",
    react: typeof window.React,
    reactDom: typeof window.ReactDOM
  }));
  console.log("Namello browser smoke result:", JSON.stringify(result));
  if (!result.mounted || result.rootChildren < 1) throw new Error(`Namello did not mount: ${result.bootError || "root is empty"}`);
  if (result.react !== "object" || result.reactDom !== "object") throw new Error("React/ReactDOM globals are unavailable");
  const blockingPageErrors = pageErrors.filter(message => !(/\/nfs\.faireconomy\.media\/ff_calendar_[^ ]+ due to access control checks/.test(message)));
  if (blockingPageErrors.length) throw new Error("Browser JavaScript errors: " + JSON.stringify(blockingPageErrors));
  if (pageErrors.length) console.log("Ignored optional external calendar CORS issue:", JSON.stringify(pageErrors));
  const blockingFailedRequests = failedRequests.filter(item => !(/https?:\\/\\/nfs\\.faireconomy\\.media\\/ff_calendar_[^?]+/.test(item.url)));
  if (blockingFailedRequests.length) throw new Error("Failed browser requests: " + JSON.stringify(blockingFailedRequests));
  if (failedRequests.length) console.log("Ignored optional external calendar network failure:", JSON.stringify(failedRequests));
  console.log("Browser smoke test passed: React and ReactDOM loaded and Namello mounted.");
} finally {
  if (browser) await browser.close();
  await new Promise(resolve => server.close(resolve));
}
