این پوشه شامل سه وورک‌فلو فعال GitHub Actions است:

1. `.github/workflows/android-debug-apk.yml` — ساخت APK آزمایشی (Debug)
2. `.github/workflows/android-release-apk.yml` — ساخت APK انتشار امضاشده (Release)
3. `.github/workflows/android-personal-unlocked-apk.yml` — ساخت APK شخصی با قابلیت‌های Pro فعال، فقط روی شاخه `personal-unlocked`

مسیر معتبر وورک‌فلوهای GitHub Actions فقط `.github/workflows/` است. پوشه‌ها یا کپی‌های مشابه در مسیرهای دیگر، وورک‌فلو فعال محسوب نمی‌شوند.

برای ساخت نسخه Release و Personal Unlocked، Secrets امضای اندروید باید در تنظیمات مخزن تعریف شده باشند:
`ANDROID_KEYSTORE_BASE64`، `ANDROID_KEYSTORE_PASSWORD` و `ANDROID_KEY_ALIAS`.
