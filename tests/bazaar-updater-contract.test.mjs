import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const bridge = fs.readFileSync("native-bridge.js", "utf8");
const java = fs.readFileSync("native/android/MainActivity.java.tpl", "utf8");
const configure = fs.readFileSync("scripts/configure-android.mjs", "utf8");

test("Bazaar update button is intercepted only in native Android and calls the native updater", () => {
  assert.ok(bridge.includes("بروزرسانی به آخرین نسخه"));
  assert.ok(bridge.includes("window.NamelloAndroid.checkBazaarUpdate()"));
  assert.ok(bridge.includes("event.stopImmediatePropagation()"));
});

test("native Android bridge checks Bazaar state and routes available/downloaded updates", () => {
  for (const token of [
    "BazaarUpdater.getNewVersionState",
    "NewVersionState.NEW_VERSION_AVAILABLE",
    "NewVersionState.NEW_VERSION_DOWNLOADED",
    "NewVersionState.NO_NEW_VERSION",
    "BazaarUpdater.updateApplication",
    "BazaarUpdater.installDownloadedUpdate",
    "window.__nmBazaarUpdateResult",
  ]) assert.ok(java.includes(token), token);
  assert.equal((java.match(/\{/g) || []).length, (java.match(/\}/g) || []).length, "Java braces balanced");
});

test("Android build config includes the official BazaarUpdater SDK idempotently", () => {
  assert.ok(configure.includes("com.github.cafebazaar:bazaarUpdater:1.2.1"));
  assert.ok(configure.includes("com.github.cafebazaar:bazaarUpdater"));
});
