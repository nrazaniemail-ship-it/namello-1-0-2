import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const html = fs.readFileSync("index.html", "utf8");
function extractFn(src, name) {
  const i = src.indexOf("function " + name + "(");
  assert.ok(i >= 0, "missing function " + name);
  let d = 0, j = src.indexOf("{", i);
  for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}") { d--; if (d === 0) break; } }
  return src.slice(i, j + 1);
}
function between(a, b) { const i = html.indexOf(a), j = html.indexOf(b); assert.ok(i >= 0 && j > i, a); return html.slice(i, j + b.length); }
const v102 = between("/* NM-V102-LOGIC-BEGIN", "/* NM-V102-LOGIC-END */");
const logic = between("/* NM-TODAY-LOGIC-BEGIN", "/* NM-TODAY-LOGIC-END */");
const ui = between("/* NM-TODAY-UI-BEGIN", "/* NM-TODAY-UI-END */");
const ctx = { console, Math, Number, String, Array, Object, Set, Date, JSON, isFinite, Infinity, RegExp, parseFloat };
vm.createContext(ctx);
const deps = ["nmDashR", "nmDashNum", "nmDashPnl", "nmDashMetrics"].map(n => extractFn(html, n)).join("\n");
vm.runInContext(deps + "\n" + v102 + "\n" + logic + `
this.api = { NM_QUICK_ENTRY_ITEMS, NM_ENTRY_ITEM_LABELS, nmQuickEntryState, nmQuickItemsClean, nmQuickFormActiveItems, nmTdTodayModel, nmTdWeekStrip, nmTdInsight, nmTdNormalizeNav, nmV102ScoreModel };`, ctx);
const A = ctx.api;
const mk = (date, pnl, x = {}) => ({ status: "closed", date, time: "10:00", pnl, ...x });

test("quick entry: default visible set is 1-11, 15, 25, 33-35, 37 (item 36 now lives under More)", () => {
  assert.deepEqual([...A.NM_QUICK_ENTRY_ITEMS], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 15, 25, 33, 34, 35, 37]);
  const full = Array.from({ length: 38 }, (_, i) => i + 1);
  assert.ok(full.every(n => A.nmQuickEntryState(n, false, false) === "show"), "full entry shows everything");
  const hidden = full.filter(n => A.nmQuickEntryState(n, true, false) === "hide");
  assert.deepEqual(hidden, [12, 13, 14, 16, 17, 18, 19, 20, 21, 22, 23, 24, 26, 27, 28, 29, 30, 31, 32, 36, 38]);
  assert.ok(full.every(n => A.nmQuickEntryState(n, true, true) !== "hide"), "More reveals every hidden item");
  assert.equal(A.nmQuickEntryState(36, true, true), "extra"); assert.equal(A.nmQuickEntryState(15, true, true), "show");
});
test("quick entry: custom profile decides the visible set; bad data falls back safely", () => {
  const items = [1, 3, 36];
  assert.equal(A.nmQuickEntryState(36, true, false, items), "show");
  assert.equal(A.nmQuickEntryState(2, true, false, items), "hide");
  assert.equal(A.nmQuickEntryState(2, true, true, items), "extra");
  assert.deepEqual([...A.nmQuickItemsClean([3, "5", 5, 0, 39, 2.5, "x", 1])], [1, 3, 5]);
  const st = { active: "Mine", profiles: { Mine: { items: [9, 1, 9, 77] } } };
  assert.deepEqual([...A.nmQuickFormActiveItems(st)], [1, 9]);
  assert.deepEqual([...A.nmQuickFormActiveItems({ active: "namello", profiles: st.profiles })], [...A.NM_QUICK_ENTRY_ITEMS]);
  assert.deepEqual([...A.nmQuickFormActiveItems({ active: "Gone", profiles: {} })], [...A.NM_QUICK_ENTRY_ITEMS]);
  assert.deepEqual([...A.nmQuickFormActiveItems(null)], [...A.NM_QUICK_ENTRY_ITEMS]);
  assert.equal(Object.keys(A.NM_ENTRY_ITEM_LABELS).length, 38);
});
test("today model: P&L, win rate, consecutive losses, R and open trades", () => {
  const t = [mk("2026-10-19", 100, { time: "09:00", riskDollar: 50 }), mk("2026-10-19", -40, { time: "10:00" }), mk("2026-10-19", -20, { time: "11:00" }),
    mk("2026-10-18", 999), { status: "open", date: "2026-10-18", pair: "XAUUSD" }];
  const m = A.nmTdTodayModel(t, "2026-10-19");
  assert.equal(m.n, 3); assert.equal(m.pnl, 40); assert.equal(m.wins, 1); assert.equal(m.losses, 2); assert.equal(m.consec, 2);
  assert.equal(Math.round(m.winRate), 33); assert.equal(m.sumR, 2); assert.equal(m.open.length, 1);
  assert.equal(A.nmTdTodayModel([], "2026-10-19").sumR, null);
});
test("week strip covers seven days ending today", () => {
  const s = A.nmTdWeekStrip([mk("2026-10-19", 50), mk("2026-10-13", -10)], "2026-10-19");
  assert.equal(s.length, 7); assert.equal(s[0].date, "2026-10-13"); assert.equal(s[6].date, "2026-10-19");
  assert.equal(s[6].pnl, 50); assert.equal(s[0].n, 1); assert.equal(s[3].n, 0);
});
test("insight priority: live tilt > repeated mistake > weekday history > none", () => {
  const today = "2026-10-19";   // Monday
  const tilt = A.nmTdTodayModel([mk(today, -1, { time: "09:00" }), mk(today, -1, { time: "10:00" })], today);
  assert.deepEqual({ ...A.nmTdInsight([], today, tilt) }, { key: "consec", n: 2 });
  const none = A.nmTdTodayModel([], today);
  assert.equal(A.nmTdInsight([], today, none).key, "none");
  const mist = ["2026-10-10", "2026-10-11", "2026-10-12"].map(d => mk(d, -5, { disciplineMistakes: ["fomo"] }));
  const im = A.nmTdInsight(mist, today, none, k => "LABEL-" + k);
  assert.equal(im.key, "mistake"); assert.equal(im.label, "LABEL-fomo"); assert.equal(im.n, 3);
  const mondays = ["2026-10-12", "2026-10-05", "2026-09-28", "2026-09-21", "2026-09-14", "2026-09-07"];
  assert.equal(A.nmTdInsight(mondays.map(d => mk(d, -10)), today, none).key, "weekday_bad");
  assert.equal(A.nmTdInsight(mondays.map(d => mk(d, 10)), today, none).key, "weekday_good");
  assert.equal(A.nmTdInsight(mondays.slice(0, 5).map(d => mk(d, -10)), today, none).key, "none");   // too little history
});
test("nav order: new tab is inserted before its neighbour, user order is kept", () => {
  const defaults = ["today", "dashboard", "live", "news"];
  assert.deepEqual([...A.nmTdNormalizeNav(["news", "dashboard", "live"], defaults)], ["news", "today", "dashboard", "live"]);
  assert.deepEqual([...A.nmTdNormalizeNav(null, defaults)], defaults);
  assert.deepEqual([...A.nmTdNormalizeNav(["live", "x", "live", "today"], defaults)], ["dashboard", "live", "today", "news"]);   // unknown/duplicate keys dropped, missing ones go before their next known neighbour
});

test("integration contract: tab registered everywhere, buttons and FAB wired to the journal form", () => {
  assert.ok(/const NM_DEFAULT_NAV_ORDER = \["today","journal"/.test(html), "Journal now comes before the Dashboard");
  assert.ok(html.includes("return nmTdNormalizeNav(migrated, NM_DEFAULT_NAV_ORDER);"));
  assert.ok(html.includes('tab_today: "امروز"') && html.includes('tab_today: "Today"'));
  assert.equal(html.split('today:[t("tab_today"),NmTodayIcon]').length - 1, 2, "both nav renderers (bottom bar and vertical menu)");
  assert.ok(html.includes('today:"امروز",dashboard:"داشبورد"'), "nav order settings label");
  assert.ok(html.includes('tab === "today" && RE(NmTodayLayer'));
  assert.ok(html.includes("RE(NmQuickLogFab, { onClick: openQuickTradeForm })"), "the + button opens the journal quick entry");
  assert.ok(html.includes("onQuickLog: openQuickTradeForm"));
  assert.ok(!/NmQuickLogSheet|nmTdBuildQuickTrade|quickOpen/.test(html), "the old separate quick-log sheet is gone");
  assert.ok(!/localStorage/.test(logic));
  assert.ok((ui.match(/localStorage/g) || []).length === 2 && ui.includes("localStorage.getItem(NM_FAB_KEY)") && ui.includes("localStorage.setItem(NM_FAB_KEY"), "only the FAB position (a UI preference) uses localStorage");
});
test("journal: 'ثبت ورود' button is now 'ثبت کامل' and a 'ثبت سریع' button opens the same form", () => {
  assert.ok(html.includes('onClick: () => openNewTradeForm(), className: "flex-1'), "full entry opener never forwards the click event as the quick flag");
  assert.ok(html.includes("onClick: openQuickTradeForm, className: \"flex-1") || html.includes('onClick: openQuickTradeForm, className: "flex-1'));
  assert.ok(html.includes('"ثبت کامل"),') && html.includes('"ثبت سریع"))'));
  assert.ok(html.includes("function openNewTradeForm(quick) {\n        setEntryQuick(quick === true); setEntryMore(false);"));
  assert.ok(html.includes("function openQuickTradeForm() { openNewTradeForm(true); }"));
});
test("entry form: every numbered item keeps its number and is routed through the quick-entry visibility helpers", () => {
  const a = html.indexOf("w-full rounded-t-2xl p-4 max-h-[85vh]"), e = html.indexOf("closingTrade && (React.createElement", a);
  assert.ok(a > 0 && e > a);
  const form = html.slice(a, e);
  for (let n = 1; n <= 38; n++) {
    assert.ok(form.includes("numLabel(" + n + ","), "item " + n + " still numbered");
    const routed = new RegExp("qOrd\\(" + n + ",").test(form) || new RegExp("qCell\\(" + n + ",").test(form);
    assert.ok(routed, "item " + n + " must be controlled by the quick-entry settings");
  }
  assert.ok(form.includes("qGroup([1, 2],") && form.includes("qGroup([27, 28],"), "two-item rows");
  assert.ok(/qOrd\(40, RE\(NmCustomFieldsFormSection/.test(form), "custom inputs are always under More");
  assert.ok(form.includes("entrySaveBtn(40)") && form.includes("entrySaveBtn(999)") && form.includes("order: 50"));
  assert.ok(form.includes('entryMore ? "▴ کمتر" : "▾ بیشتر"'));
  assert.ok(html.includes("nmQuickEntryState(n, entryQuick, entryMore, quickItems)"));
  assert.equal((form.match(/RE\(NmDirBoxGroup/g) || []).length, 2, "items 9 and 10 use boxed options");
});
test("Exit What-if reads the journal's stop PRICE field (regression)", () => {
  assert.ok(html.includes("[t.plannedStopPrice, t.stop, t.stops && t.stops[0]]"));
});
test("English UI: all Persian strings of the new code translate cleanly", () => {
  const a = html.indexOf("const EN_UI_PHRASES = {"), e = html.indexOf("/* در حالت English، پیام‌های alert/confirm/prompt");
  const c2 = { console, Object, Map, RegExp, String, Array, Number, JSON };
  vm.createContext(c2);
  vm.runInContext(html.slice(a, e) + "\nthis.tr = nmEnglishTranslateText; this.full = EN_UI_FULL;", c2);
  const lits = new Set();
  for (const m of (logic + ui).matchAll(/"((?:[^"\\\n]|\\.)*)"/g)) if (/[\u0600-\u06ff]/.test(m[1])) lits.add(m[1]);
  assert.ok(lits.size > 20);
  // These Persian price labels are deliberately paired with explicit enPrice
  // values in NM_PRO_PRODUCTS; they are catalog data, not untranslated UI copy.
  const localizedCatalogPrices = new Set(["۱۵۰٬۰۰۰ تومان", "۳۰۰٬۰۰۰ تومان", "۶۰۰٬۰۰۰ تومان", "۹۰۰٬۰۰۰ تومان"]);
  assert.deepEqual([...lits].filter(x => /[\u0600-\u06ff]/.test(c2.tr(x)) && !localizedCatalogPrices.has(x)), []);
  assert.deepEqual([...lits].filter(x => x.trim().split(/\s+/).length >= 4 && !(x in c2.full || x.trim() in c2.full)), [], "multi-word strings need full English entries");
  assert.equal(c2.tr("ثبت سریع"), "Quick Entry"); assert.equal(c2.tr("ثبت کامل"), "Full Entry");
});

test("What's New: the release note has a full English entry", () => {
  const note = html.match(/const NM_CHANGELOG = \[[^\]]*?"(ارتقاء بدون تغییر نسخه:[^"]*)",\n\];/)[1];
  assert.ok(note.length > 300 && note.length < 3000);
  const a = html.indexOf("const EN_UI_PHRASES = {"), e = html.indexOf("/* در حالت English، پیام‌های alert/confirm/prompt");
  const c2 = { console, Object, Map, RegExp, String, Array, Number, JSON };
  vm.createContext(c2);
  vm.runInContext(html.slice(a, e) + "\nthis.tr = nmEnglishTranslateText;", c2);
  const en = c2.tr(note);
  assert.ok(!/[\u0600-\u06ff]/.test(en) && en.includes("Quick Entry”") || en.includes("Quick Entry") && en.startsWith("Upgrade without a version change"));
});

test("today: the no-account message points to the Journal tab and to restoring a backup", () => {
  const t = html.slice(html.indexOf("function NmTodayLayer("), html.indexOf("/* NM-TODAY-UI-END */"));
  const msg = "ابتدا از زبانه ژورنال یک حساب ایجاد کنید. یا پس از بازیابی فایل پشتیبان در نمایه تنظیمات، یک حساب در نمایه ژورنال انتخاب کنید.";
  assert.ok(t.includes('"' + msg + '"') && !t.includes("ابتدا از زبانه نمایه یک حساب ایجاد کنید."));
  const a = html.indexOf("const EN_UI_PHRASES = {"), e = html.indexOf("/* در حالت English، پیام‌های alert/confirm/prompt");
  const c2 = { console, Object, Map, RegExp, String, Array, Number, JSON }; vm.createContext(c2);
  vm.runInContext(html.slice(a, e) + "\nthis.tr = nmEnglishTranslateText;", c2);
  assert.equal(c2.tr(msg), "First create an account from the Journal tab, or after restoring a backup file in the Settings profile, choose an account in the Journal profile.");
});
