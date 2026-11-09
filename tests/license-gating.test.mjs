import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync("index.html", "utf8");
const nativeTemplate = fs.readFileSync("native/android/CafeBazaarBillingPlugin.kt.tpl", "utf8");
const configScript = fs.readFileSync("scripts/configure-android.mjs", "utf8");

test("Cafe Bazaar catalog matches all five configured products, terms and Rial prices", () => {
  for (const sku of ["trial_subscription", "namello_pro_yearly", "namello_pro_6_months", "namello_pro_3_months", "namello_pro_monthly"]) {
    assert.ok(html.includes(`productId: "${sku}"`), `missing Bazaar SKU: ${sku}`);
  }
  assert.match(html, /productId: "trial_subscription".*title: "اشتراک آزمایشی".*typeLabel: "اشتراک آزمایشی".*duration: "۷ روز".*price: "رایگان"/);
  assert.match(html, /productId: "namello_pro_yearly".*title: "اشتراک یک‌ساله نملو پرو".*typeLabel: "اشتراکی".*duration: "۳۶۵ روزه".*price: "۹٬۰۰۰٬۰۰۰ ریال".*priceValue: "9000000"/);
  assert.match(html, /productId: "namello_pro_6_months".*title: "اشتراک شش‌ماهه نملو پرو".*typeLabel: "اشتراکی".*duration: "۱۸۰ روزه".*price: "۶٬۰۰۰٬۰۰۰ ریال".*priceValue: "6000000"/);
  assert.match(html, /productId: "namello_pro_3_months".*title: "اشتراک سه‌ماهه نملو پرو".*typeLabel: "اشتراکی".*duration: "۹۰ روزه".*price: "۳٬۰۰۰٬۰۰۰ ریال".*priceValue: "3000000"/);
  assert.match(html, /productId: "namello_pro_monthly".*title: "اشتراک ماهانه نملو پرو".*typeLabel: "اشتراکی".*duration: "۳۰ روزه".*price: "۱٬۵۰۰٬۰۰۰ ریال".*priceValue: "1500000"/);
  assert.match(html, /const NM_PRO_TRIAL_MS = 7 \* 24 \* 60 \* 60 \* 1000;/);
  assert.match(html, /const NM_TRIAL_PRODUCT_ID = "trial_subscription"/);
  assert.match(html, /NM_PRO_PAID_PRODUCT_IDS/);
  assert.match(html, /const productIdOf = x => x && \(x\.productId \|\| x\.sku\);[\s\S]*?activeTrialPurchase = list\.find\(x => productIdOf\(x\) === NM_TRIAL_PRODUCT_ID\)/);
});

test("Bazaar billing bridge verifies subscriptions and supports every selected SKU", () => {
  assert.match(html, /const NM_BAZAAR_RSA_PUBLIC_KEY = "MIHNMA0GCSqGSIb3DQEBAQUAA4G7/);
  assert.match(nativeTemplate, /SecurityCheck\.Enable/);
  assert.match(nativeTemplate, /subscribeProduct/);
  assert.match(nativeTemplate, /getSubscribedProducts/);
  assert.match(nativeTemplate, /getSubscriptionSkuDetails/);
  assert.match(nativeTemplate, /private val ALLOWED_PRODUCT_IDS = setOf/);
  for (const sku of ["trial_subscription", "namello_pro_monthly", "namello_pro_3_months", "namello_pro_6_months", "namello_pro_yearly"]) {
    assert.ok(nativeTemplate.includes(`"${sku}"`), `native allowlist missing ${sku}`);
  }
  assert.equal((nativeTemplate.match(/productId !in ALLOWED_PRODUCT_IDS/g) || []).length, 2);
  assert.doesNotMatch(configScript, /keytool -genkeypair/);
});

test("Bazaar trial SKU and account-bound Namello trial both grant Pro for at most seven days", () => {
  assert.match(html, /function nmProHasAccess\(lic\)/);
  assert.match(html, /subscriptionActive \|\| s\.trialActive/);
  assert.match(html, /const localTrialActive = !subscriptionActive && !bazaarTrialActive && now >= trialStartedAt && now - trialStartedAt < NM_PRO_TRIAL_MS;[\s\S]*?const trialActive = bazaarTrialActive \|\| localTrialActive;/);
  assert.match(html, /nmBackendRequest\("\/v1\/pro\/trial"/);
  assert.match(html, /trialServerBound/);
  assert.match(html, /trialStartedAt = Math\.min\(trialStartedAt, serverStartedAt\)/);
  assert.match(html, /NM_PRO_TRIAL_MS = 7 \* 24 \* 60 \* 60 \* 1000/);
});

test("Pro layers route to paywall without rendering their contents while access is unavailable", () => {
  for (const tab of ["dashboard", "live", "exportall"]) {
    assert.ok(html.includes(`tab === "${tab}" && (!nmProAccess ? RE(NmProPaywall`), `${tab} should be gated`);
  }
  assert.match(html, /function NmProPaywall/);
});

test("Pro feature catalog includes journal exports and the requested Settings features", () => {
  for (const feature of ["journal_exports", "settings_notifications", "settings_quick_launch", "settings_return_button", "settings_session_timer"]) {
    assert.ok(html.includes(`${feature}: { label:`), feature);
  }
});
