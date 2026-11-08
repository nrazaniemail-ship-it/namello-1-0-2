import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync("index.html", "utf8");

test("Cafe Bazaar trial product is explicitly listed as a seven-day free subscription", () => {
  assert.match(html, /productId: "trial_subscription".*title: "اشتراک آزمایشی".*typeLabel: "اشتراک آزمایشی".*duration: "۷ روز".*price: "رایگان"/);
  assert.match(html, /const NM_PRO_TRIAL_MS = 7 \* 24 \* 60 \* 60 \* 1000;/);
  assert.match(html, /trialActive = activeProductId === "trial_subscription"/);
});

test("No client-side or backend-local timer grants Pro without a Bazaar entitlement", () => {
  assert.doesNotMatch(html, /nmBackendRequest\("\/v1\/pro\/trial"/);
  assert.doesNotMatch(html, /trialStartedAt = now/);
  assert.match(html, /getSubscribedProducts/);
});
