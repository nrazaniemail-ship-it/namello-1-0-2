import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync("index.html", "utf8");

test("Cafe Bazaar trial product is explicitly listed as a seven-day free subscription", () => {
  assert.match(html, /productId: "trial_subscription".*title: "اشتراک آزمایشی".*typeLabel: "اشتراک آزمایشی".*duration: "۷ روز".*price: "رایگان"/);
  assert.match(html, /const NM_PRO_TRIAL_MS = 7 \* 24 \* 60 \* 60 \* 1000;/);
  assert.match(html, /bazaarTrialActive = !!trialPurchase && !paidPurchase/);
  assert.match(html, /trialActive = bazaarTrialActive \|\| \(now >= trialStartedAt && now - trialStartedAt < NM_PRO_TRIAL_MS\)/);
});

test("Seven-day Namello trial is persisted per backend account and falls back locally offline", () => {
  assert.match(html, /nmBackendRequest\("\/v1\/pro\/trial"/);
  assert.match(html, /trialStartedAt = now/);
  assert.match(html, /trialServerBound/);
  assert.match(html, /trialStartedAt = Math\.min\(trialStartedAt, serverStartedAt\)/);
  assert.match(html, /getSubscribedProducts/);
});
