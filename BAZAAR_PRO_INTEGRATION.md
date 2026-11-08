# Namello Pro / Cafe Bazaar subscriptions

- App version: 1.0.2 (Version Code 76)
- Billing SDK: Cafe Bazaar Poolakey 2.1.0 through the Capacitor 7 native bridge.
- RSA public key is the public key copied from the Namello Cafe Bazaar developer panel. It is not the APK signing keystore.

## Product catalog — must match Cafe Bazaar

| SKU | Title | Type / duration | Price |
|---|---|---:|---:|
| `trial_subscription` | اشتراک آزمایشی | اشتراک آزمایشی · ۷ روز | رایگان |
| `namello_pro_yearly` | اشتراک یک‌ساله نملو پرو | اشتراکی · ۳۶۵ روزه | ۹٬۰۰۰٬۰۰۰ ریال |
| `namello_pro_6_months` | اشتراک شش‌ماهه نملو پرو | اشتراکی · ۱۸۰ روزه | ۶٬۰۰۰٬۰۰۰ ریال |
| `namello_pro_3_months` | اشتراک سه‌ماهه نملو پرو | اشتراکی · ۹۰ روزه | ۳٬۰۰۰٬۰۰۰ ریال |
| `namello_pro_monthly` | اشتراک ماهانه نملو پرو | اشتراکی · ۳۰ روزه | ۱٬۵۰۰٬۰۰۰ ریال |

The app includes all five SKUs in the selection and lookup catalog. Paid plans are matched separately from the free trial SKU. The Bazaar trial SKU is recognized as a trial entitlement; Namello also retains a seven-day first-use trial. When signed in, the first-use trial start is persisted per account by /v1/pro/trial; without a backend session, device-local storage is used. The earlier of the local and server timestamps is retained to avoid extending a trial after sign-in.

Displayed fallback prices use Rial and match the Bazaar table. When Bazaar returns its own localized SKU price, that store-provided value is displayed. The app does not use the hardcoded price to charge the customer; Bazaar controls checkout pricing.

## Verification checklist

1. Confirm all five product IDs exist and are active/configured in Cafe Bazaar Pishkhan, with exactly the titles, types, durations, and prices listed above.
2. Install the signed APK through Bazaar test/review distribution, with Bazaar installed and signed in.
3. Verify the free trial SKU can be queried/purchased as configured by Bazaar and unlocks Pro only while Bazaar reports it active.
4. Verify the Namello first-use trial lasts no more than seven days, persists per backend account after sign-in, and expires correctly.
5. Test each paid SKU separately: native payment sheet, successful purchase, active-subscription query, app restart, restore, and expiry/renewal behavior.
6. Confirm cancelled or failed purchases do not grant access; absent/expired subscriptions and expired trials lock Pro features.
7. Run the complete automated test suite, build a signed Android APK, and test on a physical device before production release.

Source-level alignment and contract tests do not prove the Bazaar-side products are correctly configured or that production billing works. Those require Bazaar test purchases and device-level validation.
