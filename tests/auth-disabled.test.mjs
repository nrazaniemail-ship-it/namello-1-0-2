import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync("index.html", "utf8");

test("app starts without a login or Firebase authentication gate", () => {
  assert.ok(!html.includes('id="namello-auth-gate"'));
  assert.ok(!html.includes('id="namello-auth-gate-script"'));
  assert.ok(!html.includes("firebase-app-compat.js"));
  assert.ok(html.includes('<div id="root"></div>'));
});

test("Backend account login and cloud Sync UI remain disabled without deleting backend code", () => {
  assert.match(html, /function NmBackendSyncCard\(\{showToast\}\)\{\s*return null;/);
  assert.ok(fs.existsSync("backend/server.mjs"));
  const server = fs.readFileSync("backend/server.mjs", "utf8");
  assert.ok(server.includes("/v1/auth/firebase/verify"));
  assert.ok(server.includes("/v1/auth/google/verify"));
});
