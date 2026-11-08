import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const html = fs.readFileSync("index.html", "utf8");
const widget = fs.readFileSync("widget.html", "utf8");
function extractFn(src, name) {
  const i = src.indexOf("function " + name + "(");
  assert.ok(i >= 0, "missing function " + name);
  let d = 0, j = src.indexOf("{", i);
  for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}") { d--; if (d === 0) break; } }
  return src.slice(i, j + 1);
}

/* ---------- theme: direct dark / light toggle only ---------- */
const th = {}; vm.createContext(th);
vm.runInContext(extractFn(html, "nmNormalizeThemeMode")
  + "\nconst nmResolveTheme = mode => nmNormalizeThemeMode(mode) || 'dark';"
  + "\nthis.NM_THEME_MODES = ['dark', 'light']; this.api = { nmNormalizeThemeMode, nmResolveTheme };", th);
test("theme: only dark and light are supported; legacy system preference falls back safely", () => {
  const T = th.api;
  assert.equal(T.nmNormalizeThemeMode("system"), null);
  assert.equal(T.nmNormalizeThemeMode("dark"), "dark");
  assert.equal(T.nmNormalizeThemeMode("light"), "light");
  assert.equal(T.nmResolveTheme("system"), "dark");
  assert.equal(T.nmResolveTheme("dark"), "dark");
  assert.equal(T.nmResolveTheme("light"), "light");
});
test("theme: header button switches directly and system option/menu are removed", () => {
  assert.ok(html.includes('onClick: () => persistThemeMode(themeMode === "dark" ? "light" : "dark")'));
  assert.ok(!html.includes("nm-theme-menu") && !html.includes("themeMenuOpen"));
  assert.ok(!html.includes('persistThemeMode("system")') && !html.includes('themeMode === "system"'));
  assert.ok(!html.includes("NmSystemThemeIcon") && !html.includes("systemDark"));
  assert.ok(html.includes('onClick: () => persistThemeMode("dark")') && html.includes('onClick: () => persistThemeMode("light")'));
  assert.ok(!html.includes("m === 'system'"), "early boot no longer follows OS theme");
});
test("only the page header keeps the En/Fa language switch", () => {
  assert.ok(html.includes('"aria-label": "Switch language"'));
  assert.ok(html.includes('id: "nm-theme-toggle"'));
  assert.ok(html.includes('persistAppLanguage(appLanguage === "fa" ? "en" : "fa")'));
  assert.ok(!html.includes("nm-layer-language-toggle"));
});

/* ---------- floating + : light-green circle with a mathematically centred plus ---------- */
test("floating +: pencil-lead grey circle with an orange, mathematically centred plus; same drag behaviour", () => {
  const f = html.slice(html.indexOf("function NmQuickLogFab"), html.indexOf("function NmDashboard("));
  assert.ok(f.includes('background: "#4B5159"') && f.includes('color: "#F97316"') && f.includes('border: "1.5px solid #6B7280"'));
  assert.ok(f.includes('stroke: "currentColor"'), "the plus takes the orange from `color`");
  assert.ok(f.includes('display: "flex", alignItems: "center", justifyContent: "center"') && f.includes("padding: 0") && f.includes('borderRadius: "50%"'));
  assert.ok(f.includes('viewBox: "0 0 24 24"') && /x1: 12, y1: 4\.5, x2: 12, y2: 19\.5/.test(f) && /x1: 4\.5, y1: 12, x2: 19\.5, y2: 12/.test(f), "both strokes cross at the exact centre (12,12)");
  assert.ok(!/"\+"\);\s*\n}/.test(f), "no text plus any more");
  assert.ok(f.includes("onPointerDown: down") && f.includes("suppress.current"));
});

/* ---------- hour hand: phosphor green in the Sessions clock and in the widget ---------- */
test("sessions clock + widget: the hour hand is phosphor green (#39FF14)", () => {
  assert.ok(/x2: hourPt\.x, y2: hourPt\.y, stroke: "#39FF14"/.test(html));
  assert.ok(/stroke: "#39FF14", "stroke-width": 3\.4/.test(widget));
  assert.ok(!/x2: hourPt\.x, y2: hourPt\.y, stroke: "#FFFFFF"/.test(html) && !/hl = svgEl\("line"[^;]*#FFFFFF/.test(widget));
  assert.equal(fs.readFileSync("public/widget.html", "utf8"), widget, "root and public widget stay identical");
  assert.ok(widget.includes("ساعت سبز فسفری"));
});

/* ---------- mental check-in sleep: three levels ---------- */
const sl = {}; vm.createContext(sl);
vm.runInContext("const NM_V102_SLEEP_LEVELS = [{ k: \"low\", v: 5, l: \"کم\" }, { k: \"ok\", v: 7, l: \"کافی\" }, { k: \"high\", v: 9, l: \"زیاد\" }];\n" + extractFn(html, "nmV102SleepLevel") + "\nthis.api = { NM_V102_SLEEP_LEVELS, nmV102SleepLevel };", sl);
test("sleep: only کم / کافی / زیاد, stored as 5 / 7 / 9 hours so old data and analysis keep working", () => {
  const S = sl.api;
  assert.deepEqual([...S.NM_V102_SLEEP_LEVELS].map(x => x.l), ["کم", "کافی", "زیاد"]);
  assert.equal(S.nmV102SleepLevel(null), null); assert.equal(S.nmV102SleepLevel(""), null); assert.equal(S.nmV102SleepLevel("abc"), null);
  assert.equal(S.nmV102SleepLevel(5), "low"); assert.equal(S.nmV102SleepLevel("7"), "ok"); assert.equal(S.nmV102SleepLevel(9), "high");
  assert.equal(S.nmV102SleepLevel(4.5), "low"); assert.equal(S.nmV102SleepLevel(6), "ok"); assert.equal(S.nmV102SleepLevel(7.5), "ok"); assert.equal(S.nmV102SleepLevel(8), "high");   // old numeric entries map to the same buckets as the analysis
  const e = html.slice(html.indexOf("function NmV102MoodEntry"), html.indexOf("function NmV102MoodCard"));
  assert.ok(e.includes("NM_V102_SLEEP_LEVELS.map(x => ({ v: x.k, l: x.l }))") && !/type: "number"/.test(e), "no hours input any more");
  assert.ok(html.includes('{ k: "sleep", label: "خواب" }'));
});

/* ---------- Vision: ONE export, strategy included ---------- */
test("vision: strategy is the first section; the per-section Excel/PDF buttons are gone; one export covers all four sections", () => {
  assert.ok(!/function exportStrategies|function exportGoals|function exportLifeGoals|function exportGratitude/.test(html), "old per-layer export functions removed");
  assert.ok(!html.includes('tab === "strategy" &&'), "old strategy tab renders are gone");
  const gl = html.slice(html.indexOf("function GoalsLayer("), html.indexOf("function GoalsLayer(") + 9000);
  assert.ok(gl.includes("!embedded && React.createElement(\"div\", { className: \"flex gap-2 mb-4\" },"), "goals/life goals export buttons are hidden when embedded");
  const gr = html.slice(html.indexOf("function GratitudeChecklistLayer("), html.indexOf("function GratitudeChecklistLayer(") + 9000);
  assert.ok(gr.includes("!embedded && React.createElement(\"div\", { className: \"flex gap-2 mb-4\" },"));
  const v = html.slice(html.indexOf("function NmVisionLayer"), html.indexOf("function NmVisionLayer") + 2600);
  assert.ok(v.includes("strategyNode") && v.includes("onExport") && v.includes("onExportPdf") && (v.match(/nm-unified-export-btn/g) || []).length === 1 && v.includes('"خروجی Excel"') && v.includes('"خروجی PDF"'), "a single export bar");
  const ex = html.slice(html.indexOf("function nmVisionSections()"), html.indexOf("/* ---------------- financial management ---------------- */"));
  ["استراتژی", "اهداف مالی", "اهداف زندگی", "شکر گزاری"].forEach(n => assert.ok(ex.includes('name: "' + n + '"'), n));
  assert.ok(ex.includes("XLSX.utils.book_append_sheet(wb") && ex.includes('exportMultiTablesAsPdf("چشم‌انداز", nmVisionSections())') && ex.includes("namello-vision-"));
  assert.ok(html.includes("strategyNode: renderStrategyBody(), onExport: exportVision, onExportPdf: exportVisionPdf"));
  assert.ok(!html.includes("onExport: exportGoals"));
});

/* ---------- Full export covers every layer ---------- */
test("full export (Excel + PDF): every layer incl. vision parts, open trades, mental check-ins and reviews", () => {
  const i = html.indexOf("async function exportAll()"), j = html.indexOf("async function exportAllPdf()");
  const excel = html.slice(i, j), pdf = html.slice(j, j + 400000);
  for (const name of ["داشبورد", "ژورنال", "استراتژی", "اهداف", "اهداف زندگی", "شکر گزاری", "روانشناسی"]) assert.ok(excel.includes(name), "excel: " + name);
  assert.ok(excel.includes("await nmExtraExportSections(trades, { accounts, accountTypes, activeAccount, accSettings })") && pdf.includes("...(await nmExtraExportSections(trades, { accounts, accountTypes, activeAccount, accSettings })),"));
  const extra = html.slice(html.indexOf("async function nmExtraExportSections"), html.indexOf("const NmVisionIcon"));
  ["معاملات باز", "حال ذهنی", "بازبینی‌ها"].forEach(n => assert.ok(extra.includes('name: "' + n + '"'), n));
  assert.ok(extra.includes("NM_CHECKIN_KEY") && extra.includes("NM_REVIEWS_KEY") && extra.includes('t.status === "open"'));
  // every named sheet of the full workbook has a unique name
  const names = [...excel.matchAll(/book_append_sheet\(wb, [^;]*?, "([^"]+)"\)/g)].map(m => m[1]);
  assert.equal(new Set(names).size, names.length, "unique sheet names");
});
test("full export sheet names stay within Excel's 31-character limit (incl. the new ones)", () => {
  const extra = html.slice(html.indexOf("async function nmExtraExportSections"), html.indexOf("const NmVisionIcon"));
  for (const m of extra.matchAll(/name: "([^"]+)"/g)) assert.ok(m[1].length <= 31, m[1]);
});
