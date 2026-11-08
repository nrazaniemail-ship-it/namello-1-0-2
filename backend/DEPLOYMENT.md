# Namello Backend Deployment

## Default local mode

No domain, VPS, or Google Client ID is required for development. Use `localhost:8787`.

## Production defaults to secure mode

Production refuses to start unless `NAMELLO_AUTH_MODE=google` and `GOOGLE_CLIENT_ID` are configured. Set an HTTPS API domain in Caddy and exact PWA origins in `CORS_ORIGINS`.

Required production values:
- `NAMELLO_AUTH_MODE=google`
- `GOOGLE_CLIENT_ID=<real Google Web Client ID>`
- `NAMELLO_SESSION_SECRET=<long random secret>`
- `CORS_ORIGINS=https://<your-pwa-domain>`
- `NAMELLO_API_DOMAIN=<your-api-domain>`

The server stores only account metadata and encrypted sync envelopes; it does not decrypt trade data.


## ارسال فایل پشتیبان به ایمیل کاربر

برای فعال‌کردن ارسال خودکار فایل‌های JSON پشتیبان، سرویس ایمیل Resend را در محیط امن سرور تنظیم کنید؛ کلید سرویس نباید در کد PWA یا تنظیمات دستگاه کاربر قرار گیرد:

- `RESEND_API_KEY`: کلید API سرویس Resend
- `NAMELLO_BACKUP_FROM`: نشانی فرستنده‌ی تأییدشده در Resend، مانند `Namello Backups <backups@example.com>`
- `MAX_BODY_BYTES`: در صورت نیاز برای فایل‌های بزرگ‌تر، حداقل ۱۵۷۲۸۶۴۰ بایت (پیش‌فرض ۱۵ مگابایت)

ارسال فقط برای نشست Backend احراز هویت‌شده انجام می‌شود. برنامه فایل پشتیبان را پس از ایجاد موفق به مسیر `POST /v1/backup/email` می‌فرستد؛ در صورت نبود تنظیمات ایمیل، فایل محلی همچنان ساخته می‌شود و وضعیت ارسال ناموفق به کاربر گزارش می‌شود.
