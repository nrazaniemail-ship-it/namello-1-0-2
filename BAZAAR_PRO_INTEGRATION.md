# Namello Pro / Cafe Bazaar integration (work in progress)

- App version: 1.0.1 (versionCode 72)
- Subscription SKU: `namello_pro_monthly`
- Billing SDK: Cafe Bazaar Poolakey 2.1.0, via a Capacitor 7 native bridge.
- RSA public key is the public key copied from the Namello Cafe Bazaar developer panel. It is not the APK signing keystore.

## Important testing checklist

1. Confirm `namello_pro_monthly` is an active subscription product in Pishkhan.
2. Ensure the app is installed from a Bazaar test/review flow and the Bazaar app is installed and signed in.
3. Verify the subscription screen shows Bazaar's native payment UI, then restore/query active subscriptions.
4. Test the 7-day trial, then test expiry. When the user is signed in to the Namello backend, the trial start is persisted server-side per account by `/v1/pro/trial`; unauthenticated/offline use falls back to app-local storage and is not tamper-resistant until the user signs in.
5. Do not publish until the full feature gating list and a signed APK are tested on-device.

The current changes establish the native billing bridge and the central subscription/trial state. The app still requires a full end-to-end Android build and on-device test before production use.
