# Namello Pro / Cafe Bazaar integration

## Product catalog — exact Pishkhan mapping

| SKU | Bazaar title | Type | Duration | Price |
|---|---|---|---:|---:|
| `trial_subscription` | اشتراک آزمایشی | اشتراک آزمایشی | ۷ روز | رایگان |
| `namello_pro_yearly` | اشتراک یک‌ساله نملو پرو | اشتراکی | ۳۶۵ روز | ۹٬۰۰۰٬۰۰۰ ریال |
| `namello_pro_6_months` | اشتراک شش‌ماهه نملو پرو | اشتراکی | ۱۸۰ روز | ۶٬۰۰۰٬۰۰۰ ریال |
| `namello_pro_3_months` | اشتراک سه‌ماهه نملو پرو | اشتراکی | ۹۰ روز | ۳٬۰۰۰٬۰۰۰ ریال |
| `namello_pro_monthly` | اشتراک ماهانه نملو پرو | اشتراکی | ۳۰ روز | ۱٬۵۰۰٬۰۰۰ ریال |

The app UI now carries the exact five SKUs, Persian titles, product types, terms and Rial fallback prices. When Bazaar returns localized SKU details for a paid subscription, that live price is displayed instead of the fallback. The trial is always labeled رایگان / Free.

## Entitlement rules

- The trial is not silently granted by a local timer or by merely opening the app. The user must activate the `trial_subscription` offer through Bazaar.
- The trial lasts 7 days as configured for the Bazaar trial product. Pro access is granted only while Bazaar reports that SKU as an active subscription.
- Paid plans are started with Bazaar's subscription flow. The app asks Bazaar for the current active-subscription inventory on load/restore; Bazaar's active result is authoritative for expiry and renewal, rather than a locally calculated 30/90/180/365-day timer.
- Any of the four paid SKUs unlocks the same Pro feature set. The trial SKU unlocks the same features for its active seven-day period.
- The native bridge uses Poolakey 2.1.0 with local RSA signature verification enabled. The RSA public key is the key from the Cafe Bazaar developer panel, not the APK signing keystore.
- If Bazaar cannot be reached, the app must fail closed for Pro-only features; it must not infer an active subscription from a stale local flag.

## Verification checklist

1. In Pishkhan, confirm all five SKUs are active and that their title, type, duration and price match the table above.
2. Install a signed APK through the Bazaar test/review flow, with Bazaar installed and signed in.
3. Confirm the trial SKU appears as free and activates for exactly seven days; confirm it cannot be restarted after expiry if Bazaar marks the user ineligible.
4. Purchase each paid SKU in a test account and verify its returned `productId` is the selected SKU.
5. Verify active subscription restore after app restart and after reinstall on the same Bazaar account.
6. Verify expiry/cancellation/refund causes Pro access to close after Bazaar no longer reports the subscription as active.
7. Verify all Pro-gated screens/features and all free data, backup and restore paths.
8. Run the full automated test suite, Android build, and signed on-device purchase tests before release.

## Important limitation

The repository can validate the app-side catalog, native bridge wiring and entitlement rules. It cannot read the live Pishkhan catalog or prove that the five SKUs are active there. A successful end-to-end payment and expiry test on a Bazaar-installed signed APK is still required before publication.
