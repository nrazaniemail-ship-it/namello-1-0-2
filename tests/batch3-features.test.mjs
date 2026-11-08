import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";

const html = fs.readFileSync("index.html", "utf8");
function extractFn(src, name) {
  const marker = "function " + name + "(";
  const i = src.indexOf(marker);
  assert.ok(i >= 0, "missing function " + name);
  let p = i + marker.length - 1, parens = 0, quote = "", escaped = false;
  // Find the end of the parameter list before looking for the function body.
  for (; p < src.length; p++) {
    const ch = src[p];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\\\") escaped = true;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") { quote = ch; continue; }
    if (ch === "(") parens++;
    else if (ch === ")" && --parens === 0) { p++; break; }
  }
  let j = p, seekingBody = true;
  while (j < src.length && seekingBody) {
    if (/\\s/.test(src[j])) { j++; continue; }
    if (src.startsWith("//", j)) { const nl = src.indexOf("\\n", j + 2); j = nl < 0 ? src.length : nl + 1; continue; }
    if (src.startsWith("/*", j)) { const close = src.indexOf("*/", j + 2); j = close < 0 ? src.length : close + 2; continue; }
    seekingBody = false;
  }
  assert.equal(src[j], "{", "function body not found: " + name + " near " + src.slice(j, j + 80));
  let depth = 0, lineComment = false, blockComment = false;
  quote = ""; escaped = false;
  for (let k = j; k < src.length; k++) {
    const ch = src[k], next = src[k + 1];
    if (lineComment) { if (ch === "\\n") lineComment = false; continue; }
    if (blockComment) { if (ch === "*" && next === "/") { blockComment = false; k++; } continue; }
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === "\\\\") escaped = true;
      else if (ch === quote) quote = "";
      continue;
    }
    if (ch === "/" && next === "/") { lineComment = true; k++; continue; }
    if (ch === "/" && next === "*") { blockComment = true; k++; continue; }
    if (ch === "'" || ch === '"' || ch === "`") { quote = ch; continue; }
    if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return src.slice(i, k + 1);
  }
  throw new Error("unterminated function: " + name);
}
const constLine = (name) => { const m = html.match(new RegExp("const " + name + " = [^;]*;")); assert.ok(m, name); return m[0]; };
function runVmJson(source, expression) {
  const runner = `
    import vm from "node:vm";
    const ctx = {};
    vm.createContext(ctx);
    vm.runInContext(${JSON.stringify(source)}, ctx);
    console.log(JSON.stringify(${expression}));
  `;
  return JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", runner], {
    encoding: "utf8",
  }));
}

/* ---------- news box: ±30 minutes, New York time, all events, "No" otherwise ---------- */
const newsCode = [constLine("KNOWN_CURRENCIES"), "currenciesInPair", "nyWallTimeToUTC", "nmNewsEventMs", "nmNewsTitlesForTrade", "findNewsForTrade"]
  .map(x => x.startsWith("const") ? x : extractFn(html, x)).join("\n");
const NEWS_SCRIPT = newsCode + `
const ev = [
  { title: "Non-Farm Employment Change", currency: "USD", datetime: "2026-10-02T08:30:00-04:00" },
  { title: "Unemployment Rate", currency: "USD", datetime: "2026-10-02T08:30:00-04:00" },
  { title: "ISM Services PMI", currency: "USD", datetime: "2026-10-02T10:00:00-04:00" },
  { title: "ECB Press Conference", currency: "EUR", datetime: "2026-10-02T08:45:00-04:00" },
  { title: "Naive Event", currency: "USD", datetime: "2026-10-05 14:00:00" },
];
const out = {
  atNews: nmNewsTitlesForTrade(ev, "XAUUSD", "2026-10-02", "08:30"),
  before30: nmNewsTitlesForTrade(ev, "XAUUSD", "2026-10-02", "08:00"),
  after30: nmNewsTitlesForTrade(ev, "XAUUSD", "2026-10-02", "09:00"),
  before31: nmNewsTitlesForTrade(ev, "XAUUSD", "2026-10-02", "07:59"),
  after31: nmNewsTitlesForTrade(ev, "XAUUSD", "2026-10-02", "09:01"),
  ism: nmNewsTitlesForTrade(ev, "XAUUSD", "2026-10-02", "09:45"),
  eurusd: nmNewsTitlesForTrade(ev, "EURUSD", "2026-10-02", "08:40"),
  gbpjpy: nmNewsTitlesForTrade(ev, "GBPJPY", "2026-10-02", "08:30"),
  none: nmNewsTitlesForTrade(ev, "XAUUSD", "2026-10-02", "12:00"),
  naive: nmNewsTitlesForTrade(ev, "XAUUSD", "2026-10-05", "14:10"),
  joined: findNewsForTrade(ev, "XAUUSD", "2026-10-02", "08:35"),
  empty: nmNewsTitlesForTrade([], "XAUUSD", "2026-10-02", "08:35"),
  badTime: nmNewsTitlesForTrade(ev, "XAUUSD", "2026-10-02", ""),
};
console.log(JSON.stringify(out));`;
function runNews(tz) {
  // Run each timezone in a fresh Node process. Mutating process.env.TZ inside
  // the node:test worker can leave timezone-related async resources behind.
  const runner = `
    import vm from "node:vm";
    const NEWS_SCRIPT = ${JSON.stringify(NEWS_SCRIPT)};
    const ctx = { console, Date, Math, Number, String, Set, Array };
    vm.createContext(ctx);
    vm.runInContext(
      NEWS_SCRIPT.replace("console.log(JSON.stringify(out));", "this.out = out;"),
      ctx
    );
    console.log(JSON.stringify(ctx.out));
  `;
  const output = execFileSync(process.execPath, ["--input-type=module", "-e", runner], {
    encoding: "utf8",
    env: { ...process.env, TZ: tz },
  });
  return JSON.parse(output);
}

test("news box: ±30 minutes around the event, inclusive, all events listed, 'No' (empty) otherwise", () => {
  const r = runNews("America/New_York");
  assert.deepEqual(r.atNews, ["Non-Farm Employment Change", "Unemployment Rate"]);
  assert.deepEqual(r.before30, ["Non-Farm Employment Change", "Unemployment Rate"]);   // exactly 30 min before
  assert.deepEqual(r.after30, ["Non-Farm Employment Change", "Unemployment Rate"]);   // 09:00 is exactly 30 min after NFP; ISM (10:00) is 60 min away
  assert.deepEqual(r.ism, ["ISM Services PMI"]); assert.deepEqual(r.before31, []); assert.deepEqual(r.after31.includes("Non-Farm Employment Change"), false);
  assert.deepEqual(r.eurusd, ["Non-Farm Employment Change", "Unemployment Rate", "ECB Press Conference"]);   // EURUSD carries both currencies
  assert.deepEqual(r.gbpjpy, []);                       // no GBP/JPY events
  assert.deepEqual(r.none, []); assert.deepEqual(r.empty, []); assert.deepEqual(r.badTime, []);
  assert.deepEqual(r.naive, ["Naive Event"]);           // offset-less datetimes are read as New York time
  assert.equal(r.joined, "Non-Farm Employment Change + Unemployment Rate");
});
test("news box: result does not depend on the device time zone (regression: trade time is NY wall-clock)", () => {
  const ny = runNews("America/New_York");
  for (const tz of ["Asia/Tehran", "Asia/Tokyo", "Europe/London", "Pacific/Auckland", "UTC"]) assert.deepEqual(runNews(tz), ny, tz);
});
test("news box UI shows the titles, or 'خیر' when nothing is within the window", () => {
  assert.ok(html.includes("nmNewsTitlesForTrade(newsEvents, openForm.pair, openForm.date, openForm.time)"));
  assert.ok(/"خیر", \(newsEvents \|\| \[\]\)\.length \? null/.test(html));
  assert.ok(html.includes("function findNewsForTrade(newsEvents, pair, dateStr, timeStr) { return nmNewsTitlesForTrade(newsEvents, pair, dateStr, timeStr).join(\" + \"); }"));
});

/* ---------- floating + button: clamping, defaults, saved fractions ---------- */
const fabSource = ["const NM_FAB_KEY = 'namello_fab_pos_v1', NM_FAB_SIZE = 54;", "nmFabClamp", "nmFabDefault", "nmFabFromSaved", "nmFabToSaved"].map(x => x.startsWith("const") ? x : extractFn(html, x)).join("\n")
  + "\nthis.api = { nmFabClamp, nmFabDefault, nmFabFromSaved, nmFabToSaved };";
const fab = runVmJson(fabSource, `(() => {
  const F = ctx.api;
  const saved = F.nmFabToSaved({ x: 100, y: 300 }, 400, 800);
  const fallbackLtr = F.nmFabClamp(F.nmFabDefault(400, 800, false), 400, 800);
  const fallbackRtl = F.nmFabClamp(F.nmFabDefault(400, 800, true), 400, 800);
  return {
    clampLow: F.nmFabClamp({ x: -50, y: 5000 }, 400, 800),
    clampHigh: F.nmFabClamp({ x: 9999, y: -3 }, 400, 800),
    defaultLtr: F.nmFabDefault(400, 800, false),
    defaultRtl: F.nmFabDefault(400, 800, true),
    saved,
    back: F.nmFabFromSaved(saved, 400, 800, false),
    rotated: F.nmFabFromSaved(saved, 800, 400, false),
    fromNull: F.nmFabFromSaved(null, 400, 800, false),
    fallbackLtr,
    fromInvalid: F.nmFabFromSaved({ fx: "x" }, 400, 800, true),
    fallbackRtl
  };
})()`);
test("floating + : constants match the app and positions are always fully on screen, sensible defaults, round-trips through saved fractions", () => {
  assert.ok(html.includes('const NM_FAB_KEY = "namello_fab_pos_v1", NM_FAB_SIZE = 54;'), "test constants mirror the app");
  assert.deepEqual(fab.clampLow, { x: 8, y: 800 - 54 - 8 });
  assert.deepEqual(fab.clampHigh, { x: 400 - 54 - 8, y: 8 });
  assert.deepEqual(fab.defaultLtr, { x: 400 - 54 - 16, y: 800 - 54 - 84 });
  assert.equal(fab.defaultRtl.x, 16);   // RTL: inline-end is the left edge (previous behaviour)
  assert.ok(Math.abs(fab.back.x - 100) < 1 && Math.abs(fab.back.y - 300) < 1);
  assert.ok(fab.rotated.x >= 8 && fab.rotated.x <= 800 - 54 - 8 && fab.rotated.y >= 8 && fab.rotated.y <= 400 - 54 - 8);
  assert.deepEqual(fab.fromNull, fab.fallbackLtr);
  assert.deepEqual(fab.fromInvalid, fab.fallbackRtl);
});
test("floating + : drag moves it and never fires a click; tapping still opens the quick entry", () => {
  assert.ok(html.includes("onPointerDown: down, onPointerMove: move, onPointerUp: up"));
  assert.ok(html.includes("touchAction: \"none\"") && html.includes("position: \"fixed\""));
  assert.ok(html.includes("if (suppress.current) { suppress.current = false; return; } onClick();"));
});

/* ---------- navigation: goals + life goals + gratitude became «چشم‌انداز» ---------- */
const navSource = constLine("NM_DEFAULT_NAV_ORDER").replace(/\s+,/g, ",") + "\n" + extractFn(html, "nmTdNormalizeNav") + "\n" + extractFn(html, "nmNormalizeNavOrder") + "\nthis.f = nmNormalizeNavOrder; this.D = NM_DEFAULT_NAV_ORDER;";
const navCtx = runVmJson(navSource, `({
  D: ctx.D,
  old: ctx.f(["today", "dashboard", "journal", "strategy", "finance", "goals", "lifegoals", "gratitude", "settings"]),
  defaultOrder: ctx.f(null),
  gratitude: ctx.f(["gratitude"])
})`);
test("nav: strategy + goals + life goals + gratitude are one 'vision' tab; saved orders are migrated in place", () => {
  const D = [...navCtx.D];
  assert.ok(D.includes("vision") && !["strategy", "goals", "lifegoals", "gratitude"].some(k => D.includes(k)));
  assert.ok(D.indexOf("vision") === D.indexOf("systems") + 1, "sits where the old layers were");
  const old = ["today", "dashboard", "journal", "strategy", "finance", "goals", "lifegoals", "gratitude", "settings"];
  const r = [...navCtx.old];
  assert.equal(r.filter(k => k === "vision").length, 1);
  assert.ok(r.indexOf("vision") > r.indexOf("journal") && r.indexOf("vision") < r.indexOf("finance"), "takes the place of the first old layer (strategy)");
  assert.ok(!["strategy", "goals", "lifegoals", "gratitude"].some(k => r.includes(k)));
  assert.deepEqual([...navCtx.defaultOrder], D);
  assert.deepEqual([...navCtx.gratitude].filter(k => k === "vision"), ["vision"]);
});
test("vision layer: registered in labels/I18N/both nav renderers and renders the three sections in order", () => {
  assert.ok(html.includes('vision:"چشم‌انداز"') && html.includes('tab_vision: "چشم‌انداز"') && html.includes('tab_vision: "Vision"'));
  assert.equal(html.split('vision:[t("tab_vision"),NmVisionIcon]').length - 1, 2);
  assert.ok(html.includes('tab === "vision" && RE(NmVisionLayer'));
  assert.ok(!/tab === "goals"|tab === "lifegoals"|tab === "gratitude"/.test(html), "old tab renders are gone");
  const v = html.slice(html.indexOf("function NmVisionLayer"), html.indexOf("function NmVisionLayer") + 2600);
  const order = ["استراتژی", "اهداف مالی", "اهداف زندگی", "شکر گزاری"].map(x => v.indexOf('title: "' + x + '"'));
  assert.ok(order.every(i => i > 0) && order[0] < order[1] && order[1] < order[2] && order[2] < order[3], "strategy, financial goals, life goals, gratitude");
  assert.ok(html.includes("embedded ? \"\" : \"px-4 mt-4\"") && html.includes("!embedded && RE(NmLayerHeading"));
});

/* ---------- Today layer retired; mental readiness moved into Journal ---------- */
test("today: navigation layer is removed and its mental check-in is part of the Journal entry form", () => {
  assert.ok(!html.includes("function NmTodayLayer("));
  assert.ok(!html.includes('tab === "today" && RE(NmTodayLayer'));
  assert.ok(html.includes("function NmJournalMentalReadinessField"));
  assert.ok(html.includes('qOrd(39, React.createElement(NmJournalMentalReadinessField, { date: openForm.date, label: numLabel(39, "آمادگی روانی") }))'));
  assert.ok(html.includes('React.createElement(NmJournalMentalReadinessField, { date: editForm.date, label: numLabel(39, "آمادگی روانی") })'));
  assert.ok(html.includes("RE(NmV102MoodEntry, { checkins, saveCheckins, showDate: true, logged: model.logged })"));
  const e = html.slice(html.indexOf("function NmV102MoodEntry"), html.indexOf("function NmV102MoodCard"));
  ["mood", "energy", "focus", "stress", "sleep", "note"].forEach(k => assert.ok(e.includes(k)));
  assert.ok(!/disabled:/.test(e), "the save button is never silently disabled");
});

/* ---------- journal settings ---------- */

test("journal settings: 'فرم فعال ثبت کامل' (renamed) + new 'فرم فعال ثبت سریع' box + loss-limit card", () => {
  assert.ok(html.includes('}, "فرم فعال ثبت کامل"),') && !html.includes('}, "فرم فعال ژورنال"),'));
  assert.ok(html.includes("        modePanel,\n        RE(NmQuickFormSettings, null),"), "quick-form box sits right under the full-entry box");
  assert.ok(html.includes("RE(NmRiskCalcCard, { cfg: riskCfg, onChange: persistRiskCfg, status: riskStatus, balance: riskBalance }),") && html.includes("RE(NmAccDailyLimits, { form: accSettingsForm"), "daily loss cap lives inside the account settings; the risk calculator is its own card");
  const q = html.slice(html.indexOf("function NmQuickFormSettings"), html.indexOf("const NmVisionIcon"));
  assert.ok(q.includes('"فرم فعال ثبت سریع"') && q.includes('role: "checkbox"') && q.includes("NM_ENTRY_ITEM_COUNT"));
  assert.ok(q.includes('"Namello"') && q.includes('"سفارشی"') && q.includes('"➕ افزودن فرم"'));
  assert.ok(html.includes("window.dispatchEvent(new Event(\"namello-quickform-changed\"))") && html.includes('window.addEventListener("namello-quickform-changed", load)'));
  assert.ok(/const NM_QUICKFORM_KEY = "namello_/.test(html), "stored under a namello_* key so backups include it");
});
