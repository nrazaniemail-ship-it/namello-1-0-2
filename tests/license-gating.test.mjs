import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync("index.html", "utf8");
const nativeTemplate = fs.readFileSync("native/android/CafeBazaarBillingPlugin.kt.tpl", "utf8");
const configScript = fs.readFileSync("scripts/configure-android.mjs", "utf8");

test("Cafe Bazaar subscription SKU and public key are configured without replacing APK signing", () => {
  assert.match(html, /const NM_PRO_PRODUCT_ID = "namello_pro_monthly";/);
  assert.match(html, /const NM_BAZAAR_RSA_PUBLIC_KEY = "MIHNMA0GCSqGSIb3DQEBAQUAA4G7/);
  assert.match(html, /const NM_PRO_TRIAL_MS = 7 \* 24 \* 60 \* 60 \* 1000;/);
  assert.match(nativeTemplate, /SecurityCheck\.Enable/);
  assert.match(nativeTemplate, /subscribeProduct/);
  assert.match(nativeTemplate, /getSubscribedProducts/);
  assert.doesNotMatch(configScript, /keytool -genkeypair/);
});

test("trial and subscription entitlement unlock Pro; no trial timestamp means a trial starts", () => {
  assert.match(html, /function nmProHasAccess\(lic\)/);
  assert.match(html, /subscriptionActive \|\| s\.trialActive/);
  assert.match(html, /trialStartedAt = now; await nmStorageSet\(NM_TRIAL_KEY, trialStartedAt\)/);
  assert.match(html, /now - trialStartedAt < NM_PRO_TRIAL_MS/);
});

test("Pro layers route to paywall without rendering their contents while access is unavailable", () => {
  for (const tab of ["dashboard", "live", "finance", "exportall"]) {
    assert.ok(html.includes(`tab === "${tab}" && (!nmProAccess ? RE(NmProPaywall`), `${tab} should be gated`);
  }
  assert.match(html, /function NmProPaywall/);
  assert.match(html, /setTimeout\(\(\) => setWelcomeDone\(true\), 1900\)/);
});

test("Pro feature catalog includes journal exports and the requested Settings features", () => {
  for (const feature of ["journal_exports", "settings_notifications", "settings_quick_launch", "settings_return_button", "settings_session_timer"]) {
    assert.ok(html.includes(`${feature}: { label:`), feature);
  }
});
