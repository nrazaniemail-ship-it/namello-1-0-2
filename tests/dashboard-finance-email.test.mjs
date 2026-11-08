import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync("index.html", "utf8");
const backend = fs.readFileSync("backend/server.mjs", "utf8");

test("Theme resolver is accessed safely from the React app scope", () => {
  assert.ok(html.includes("window.nmResolveTheme = nmResolveTheme"));
  assert.ok(html.includes('const resolvedTheme = typeof window.nmResolveTheme === "function" ? window.nmResolveTheme(themeMode) : "dark";'));
});

test("Finance Management is embedded as the first collapsible dashboard section", () => {
  assert.ok(html.includes('tab === "dashboard" && React.createElement("details"'));
  assert.ok(html.includes('React.createElement("span", { className: "text-sm", "aria-hidden": true }, "💰")'));
  assert.ok(html.includes('RE(NmHeaderDots, {title:"مدیریت مالی"})'));
  assert.ok(html.includes("nm-finance-toggle-icon"));
  assert.ok(html.includes("details[open] > summary .nm-finance-toggle-icon svg"));
  assert.ok(html.indexOf('tab === "dashboard" && React.createElement("details"') < html.indexOf('RE(NmDashboardRootBoundary'));
  assert.ok(!html.includes('tab === "finance" &&'));
  assert.ok(!html.includes('"finance","systems"'));
});

test("Only the top-page language switch remains and toggles the active short code", () => {
  assert.ok(html.includes('id: "nm-theme-toggle"'));
  assert.ok(html.includes('id: "nm-language-toggle"'));
  assert.ok(html.includes('appLanguage === "fa" ? "EN" : "FA"'));
  assert.ok(!html.includes('nm-layer-language-toggle'));
  assert.ok(html.includes('const routes = { journal: "journal", dashboard: "dashboard", finance: "dashboard", sessions: "live" };'));
});

test("Backend account Sync and automatic backup email UI are intentionally hidden", () => {
  assert.ok(!html.includes('RE(NmBackendSyncCard, { showToast })'));
  assert.ok(!html.includes('ارسال خودکار فایل پشتیبان به ایمیل کاربر'));
  assert.ok(!html.includes('type: "email"'));
  assert.ok(!html.includes('function nmBkEmailIfEnabled'));
  assert.ok(html.includes('title: "امنیت، پشتیبانی"'));
  assert.ok(backend.includes("app.post('/v1/backup/email', auth"));
  assert.ok(backend.includes("RESEND_API_KEY"));
  assert.ok(backend.includes("NAMELLO_BACKUP_FROM"));
  assert.ok(backend.includes("attachments: [{ filename, content: fileBase64 }]"));
});
