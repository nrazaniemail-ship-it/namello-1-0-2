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

test("global scan: long Persian string literals in the app are translated", () => {
  const start = html.indexOf("const EN_UI_PHRASES = {");
  const end = html.indexOf("/* در حالت English، پیام‌های alert/confirm/prompt هم ترجمه می‌شوند */", start);
  assert.ok(start >= 0 && end > start, "English translator source must be present");
  const translate = new Function(html.slice(start, end) + "; return nmEnglishTranslateText;")();
  const checked = new Set();
  for (const match of html.matchAll(/"((?:[^"\\]|\\.)*)"/g)) {
    let source;
    try { source = JSON.parse('"' + match[1] + '"'); } catch { continue; }
    if (source.length < 24 || !/[\\u0600-\\u06ff]/.test(source) || checked.has(source)) continue;
    checked.add(source);
    assert.doesNotMatch(translate(source), /[\\u0600-\\u06ff]/,
      `untranslated long Persian UI string: ${source.slice(0, 100)}`);
  }
  assert.ok(checked.size > 1000, "global scan should cover the application's long Persian literals");
});

test("global scan: long Persian widget strings have English dictionary entries", () => {
  const start = widget.indexOf("const WIDGET_EN = ");
  const end = widget.indexOf("\\n};", start);
  assert.ok(start >= 0 && end > start, "widget English dictionary must be present");
  const dictionary = new Function("return (" + widget.slice(start + "const WIDGET_EN = ".length, end + 2) + ")")();
  const checked = new Set();
  for (const match of widget.matchAll(/"((?:[^"\\]|\\.)*)"/g)) {
    let source;
    try { source = JSON.parse('"' + match[1] + '"'); } catch { continue; }
    if (source.length < 24 || !/[\\u0600-\\u06ff]/.test(source) || checked.has(source)) continue;
    checked.add(source);
    assert.ok(dictionary[source], `untranslated long widget string: ${source.slice(0, 100)}`);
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
