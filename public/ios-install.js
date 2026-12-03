(() => {
  "use strict";
  const ua = navigator.userAgent || "";
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!isIOS) return;
  const isStandalone = window.navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
  if (isStandalone) return;
  const isSafari = /Safari/i.test(ua) && !/(CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo)/i.test(ua);
  let savedLanguage = "";
  try { savedLanguage = localStorage.getItem("ns_namello_app_language_v1") || ""; } catch (_) {}
  const rtl = savedLanguage === "fa" || document.documentElement.dir === "rtl" || /^fa|^ar|^ur/i.test(document.documentElement.lang || navigator.language || "");
  const copyText = rtl ? "کپی نشانی صفحه" : "Copy page link";
  const buttonText = rtl ? "نصب روی آیفون" : "Install on iPhone";
  const title = rtl ? "نصب رایگان Namello روی آیفون" : "Install Namello on iPhone";
  const closeText = rtl ? "بستن" : "Close";
  const steps = isSafari
    ? (rtl
      ? ["در نوار پایین Safari روی دکمهٔ اشتراک‌گذاری (مربع با فلش رو به بالا) بزنید.", "در فهرست بازشده، گزینهٔ «Add to Home Screen» یا «افزودن به صفحهٔ اصلی» را انتخاب کنید.", "نام Namello را تأیید کنید و روی «Add» یا «افزودن» بزنید."]
      : ["Tap the Share button in Safari (the square with the upward arrow).", "Choose “Add to Home Screen” from the share sheet. You may need to scroll down.", "Keep the name “Namello” and tap “Add”."])
    : (rtl
      ? ["این صفحه را با Safari باز کنید؛ نصب از مرورگرهای دیگر iPhone پشتیبانی نمی‌شود.", "نشانی این صفحه را کپی کنید و در Safari باز کنید.", "در Safari دکمهٔ اشتراک‌گذاری و سپس «Add to Home Screen» را انتخاب کنید."]
      : ["Open this page in Safari. iPhone home-screen installation is supported through Safari.", "Copy this page link and open it in Safari.", "In Safari, tap Share, then choose “Add to Home Screen”."]);
  const style = document.createElement("style");
  style.textContent = "#nm-ios-install-trigger{position:fixed;z-index:9998;left:50%;bottom:calc(14px + env(safe-area-inset-bottom));transform:translateX(-50%);border:1px solid #D4A64A;background:#171B22;color:#F8FAFC;padding:11px 17px;border-radius:999px;font:600 13px/1.3 system-ui,-apple-system,sans-serif;box-shadow:0 8px 28px #0008;white-space:nowrap;cursor:pointer}#nm-ios-install-overlay{position:fixed;z-index:9999;inset:0;background:#000a;display:flex;align-items:flex-end;justify-content:center;padding:16px 12px calc(16px + env(safe-area-inset-bottom));font-family:system-ui,-apple-system,sans-serif}#nm-ios-install-panel{width:min(100%,480px);max-height:85dvh;overflow:auto;background:#171B22;color:#F8FAFC;border:1px solid #343B46;border-radius:22px;padding:22px;box-shadow:0 18px 60px #0009}#nm-ios-install-panel h2{font-size:18px;margin:0 0 16px;font-weight:700}#nm-ios-install-panel ol{padding-inline-start:24px;margin:0 0 18px;line-height:1.8;font-size:14px}#nm-ios-install-panel li{padding-inline-start:4px;margin:8px 0}#nm-ios-install-panel .nm-ios-note{font-size:12px;line-height:1.7;color:#B8C0CC;margin:0 0 18px}#nm-ios-install-panel button{border:0;border-radius:12px;padding:11px 15px;font:600 13px system-ui;cursor:pointer}#nm-ios-install-copy{background:#D4A64A;color:#171B22}#nm-ios-install-close{background:#2A303A;color:#F8FAFC;margin-inline-start:8px}@media(prefers-reduced-motion:no-preference){#nm-ios-install-panel{animation:nm-ios-rise .18s ease-out}@keyframes nm-ios-rise{from{transform:translateY(14px);opacity:.7}to{transform:none;opacity:1}}}";
  document.head.appendChild(style);
  const trigger = document.createElement("button");
  trigger.id = "nm-ios-install-trigger"; trigger.type = "button"; trigger.textContent = buttonText;
  trigger.setAttribute("aria-haspopup", "dialog"); document.body.appendChild(trigger);
  let overlay;
  const close = () => { if (overlay) overlay.remove(); overlay = null; trigger.focus(); };
  const open = () => {
    if (overlay) return;
    overlay = document.createElement("div"); overlay.id = "nm-ios-install-overlay";
    overlay.innerHTML = '<section id="nm-ios-install-panel" role="dialog" aria-modal="true" aria-labelledby="nm-ios-install-title"><h2 id="nm-ios-install-title"></h2><ol></ol><p class="nm-ios-note"></p><button id="nm-ios-install-copy" type="button"></button><button id="nm-ios-install-close" type="button"></button></section>';
    const panel = overlay.querySelector("#nm-ios-install-panel");
    panel.style.direction = rtl ? "rtl" : "ltr"; panel.style.textAlign = rtl ? "right" : "left";
    panel.querySelector("h2").textContent = title;
    const list = panel.querySelector("ol");
    steps.forEach((step) => { const item = document.createElement("li"); item.textContent = step; list.appendChild(item); });
    panel.querySelector(".nm-ios-note").textContent = rtl
      ? "پس از افزودن، Namello مانند یک برنامهٔ مستقل از صفحهٔ اصلی اجرا می‌شود. نصب رایگان است و به App Store یا فایل IPA نیاز ندارد."
      : "After adding it, Namello opens from your Home Screen in its own app-like window. Installation is free and requires neither the App Store nor an IPA file.";
    const copy = panel.querySelector("#nm-ios-install-copy"); copy.textContent = copyText;
    copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(location.href); copy.textContent = rtl ? "کپی شد" : "Copied"; }
      catch (_) {
        const field = document.createElement("textarea"); field.value = location.href;
        field.style.position = "fixed"; field.style.opacity = "0"; document.body.appendChild(field); field.select();
        try { document.execCommand("copy"); copy.textContent = rtl ? "کپی شد" : "Copied"; }
        catch (_) { copy.textContent = location.href; }
        field.remove();
      }
    });
    const closeButton = panel.querySelector("#nm-ios-install-close"); closeButton.textContent = closeText;
    closeButton.addEventListener("click", close);
    overlay.addEventListener("click", (event) => { if (event.target === overlay) close(); });
    const onKeyDown = (event) => { if (event.key === "Escape") { document.removeEventListener("keydown", onKeyDown); close(); } };
    document.addEventListener("keydown", onKeyDown); document.body.appendChild(overlay); closeButton.focus();
  };
  trigger.addEventListener("click", open);
})();