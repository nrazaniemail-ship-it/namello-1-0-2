import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync("index.html", "utf8");
const widget = fs.readFileSync("widget.html", "utf8");

test("English locale starts in English and uses left-to-right layout", () => {
  assert.match(html, /<html lang="en" dir="ltr">/);
  assert.match(html, /const \[appLanguage, setAppLanguage\] = useState\("en"\)/);
  assert.match(html, /localStorage\.getItem\('ns_namello_app_language_v1'\) !== 'fa'/);
});

test("English first-launch preference is also applied to the session widget", () => {
  assert.match(widget, /<html lang="en" dir="ltr">/);
  assert.match(widget, /localStorage\.getItem\("ns_namello_app_language_v1"\) === "fa" \? "fa" : "en"/);
});

test("long-form English translation coverage includes help, legal, onboarding, and voice messages", () => {
  const match = html.match(/const NM_ENGLISH_COMPLETION = (\{[\s\S]*?\n\});/);
  assert.ok(match, "NM_ENGLISH_COMPLETION dictionary must exist");
  const dictionary = JSON.parse(match[1]);
  assert.ok(Object.keys(dictionary).length >= 80, "expected broad long-form translation coverage");
  for (const [source, translated] of Object.entries(dictionary)) {
    assert.ok(source.trim().length > 0, "translation source must not be empty");
    assert.ok(translated.trim().length > 0, `missing English translation for: ${source.slice(0, 80)}`);
    assert.doesNotMatch(translated, /[\u0600-\u06ff]/, `Persian remains in English translation for: ${source.slice(0, 80)}`);
  }
});

test("critical user-facing long Persian strings have explicit English translations", () => {
  const dictionary = JSON.parse(html.match(/const NM_ENGLISH_COMPLETION = (\{[\s\S]*?\n\});/)[1]);
  const required = [
    "ضبط صدا شروع نشد.",
    "راهنمای گام‌به‌گام استفاده از لایه‌های برنامه",
    "سیاست حفظ حریم خصوصی",
    "نملو یک ژورنال شخصی معاملات و ابزار همراه برای مدیریت فرایند معامله‌گری است. بسته به قابلیت‌های فعال، به ثبت و مرور معاملات، سازمان‌دهی حساب‌ها و استراتژی‌ها، ارزیابی رفتار بازار، پیگیری اهداف و روان‌شناسی، بررسی صورت‌حساب، مشاهده نشست‌ها و تقویم معاملاتی، تحلیل عملکرد، مدیریت یادداشت‌ها و کتابخانه و تهیه خروجی یا پشتیبان کمک می‌کند. برخی قابلیت‌های اختیاری پشتیبان‌گیری، همگام‌سازی و اتصال MT5 به تنظیم جداگانه نیاز دارند. محاسبات و خلاصه‌ها صرفاً اطلاع‌رسانی هستند و باید مستقلاً بررسی شوند."
  ];
  for (const phrase of required) assert.ok(dictionary[phrase], `missing required translation: ${phrase.slice(0, 60)}`);
});
