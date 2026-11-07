import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const server = fs.readFileSync("backend/server.mjs", "utf8");
const html = fs.readFileSync("index.html", "utf8");
test("Pro trial is account-bound in the backend and has a 7-day expiry", () => {
  assert.match(server, /CREATE TABLE IF NOT EXISTS pro_trials/);
  assert.match(server, /app.post\('\/v1\/pro\/trial', auth/);
  assert.match(server, /INSERT OR IGNORE INTO pro_trials/);
  assert.match(server, /7 \* 24 \* 60 \* 60 \* 1000/);
  assert.match(html, /nmBackendRequest\("\/v1\/pro\/trial"/);
  assert.match(html, /trialServerBound/);
});
