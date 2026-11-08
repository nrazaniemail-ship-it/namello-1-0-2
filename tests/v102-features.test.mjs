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
function between(src, a, b) {
  const i = src.indexOf(a), j = src.indexOf(b);
  assert.ok(i >= 0 && j > i, "markers " + a);
  return src.slice(i, j + b.length);
}
const logic = between(html, "/* NM-V102-LOGIC-BEGIN", "/* NM-V102-LOGIC-END */");
const ui = between(html, "/* NM-V102-UI-BEGIN", "/* NM-V102-UI-END */");

const ctx = { console, Math, Number, String, Array, Object, Set, Date, JSON, isFinite, Infinity };
vm.createContext(ctx);
const deps = ["nmDashR", "nmDashNum", "nmDashPnl", "nmDashMetrics"].map(n => extractFn(html, n)).join("\n");
vm.runInContext(deps + "\n" + logic + `
this.api = { nmV102ScoreModel, nmV102ComparePresets, nmV102CompareModel, nmV102CostsModel, nmV102ExitWhatIf, nmV102MoodModel,
  nmV102ReviewStreak, nmV102ReviewSnapshot, nmV102NormalizeLayout, nmV102WeekStart, nmV102AddDays, nmV102MonthRange, nmV102PeriodRange, nmV102Readiness };`, ctx);
const A = ctx.api;
const mk = (date, pnl, x = {}) => ({ status: "closed", date, time: "10:00", pnl, ...x });

test("score: empty, small sample and weighted result", () => {
  assert.equal(A.nmV102ScoreModel([]).score, null);
  const small = A.nmV102ScoreModel([mk("2026-10-05", 10), mk("2026-10-06", -5)]);
  assert.equal(small.ready, false);
  const good = [], days = ["05", "06", "07", "08", "09", "12", "13", "14", "15", "16"];
  days.forEach((d, i) => { good.push(mk("2026-10-" + d, 100)); good.push(mk("2026-10-" + d, i % 3 === 0 ? -40 : 60)); });
  const m = A.nmV102ScoreModel(good);
  assert.equal(m.ready, true);
  assert.ok(m.score > 80 && m.score <= 100, "score " + m.score);
  const bad = A.nmV102ScoreModel(days.flatMap(d => [mk("2026-10-" + d, -100), mk("2026-10-" + d, 20)]));
  assert.ok(bad.score < 35, "bad score " + bad.score);
});
test("score: discipline excluded when no trade carries a review, included when it does", () => {
  const plain = A.nmV102ScoreModel([mk("2026-10-05", 10), mk("2026-10-06", -5)]);
  assert.equal(plain.parts.find(p => p.key === "discipline").score, null);
  const withRev = A.nmV102ScoreModel([mk("2026-10-05", 10, { disciplineMistakes: [] }), mk("2026-10-06", -5, { disciplineMistakes: ["FOMO"] })]);
  assert.equal(withRev.parts.find(p => p.key === "discipline").raw, 50);
});
test("dates: week start is Monday, month ranges handle year boundaries", () => {
  assert.equal(A.nmV102WeekStart("2026-10-19"), "2026-10-19");
  assert.equal(A.nmV102WeekStart("2026-10-25"), "2026-10-19");
  assert.equal(A.nmV102AddDays("2026-03-01", -1), "2026-02-28");
  assert.deepEqual({ ...A.nmV102MonthRange("2026-01-15", -1) }, { from: "2025-12-01", to: "2025-12-31" });
});
test("compare: deltas and better/worse direction (lower drawdown and loss are better)", () => {
  const trades = [mk("2026-10-12", 100), mk("2026-10-13", -50), mk("2026-10-19", 200), mk("2026-10-19", -10)];
  const p = A.nmV102ComparePresets("2026-10-19");
  const m = A.nmV102CompareModel(trades, p.week.a, p.week.b);
  const row = k => m.rows.find(r => r.k === k);
  assert.equal(row("n").a, 2); assert.equal(row("n").b, 2);
  assert.equal(row("pnl").delta, 190 - 50);
  assert.equal(row("pnl").better, 1);
  assert.equal(row("maxDD").delta, 10 - 50);
  assert.equal(row("maxDD").better, 1);   // smaller drawdown than the reference period is an improvement
  assert.ok(row("avgLoss").dir === -1 && row("maxDD").dir === -1);
  assert.equal(A.nmV102CompareModel([], p.week.a, p.week.b).empty, true);
});
test("costs: gross = net minus signed commission/swap; only covered trades counted", () => {
  const t = [mk("2026-10-05", 95, { commission: -5, swap: 0, pair: "XAUUSD" }), mk("2026-10-06", -3, { commission: -5, swap: -2, pair: "EURUSD" }), mk("2026-10-07", 4, { commission: -6, pair: "XAUUSD" }), mk("2026-10-08", 50)];
  const c = A.nmV102CostsModel(t);
  assert.equal(c.n, 3); assert.equal(c.costs, -18); assert.equal(c.net, 96); assert.equal(c.gross, 114);
  assert.equal(c.flipped, 1);
  assert.equal(c.top[0].name, "XAUUSD");
  assert.equal(A.nmV102CostsModel([mk("2026-10-08", 50)]).n, 0);
});
test("exit what-if: R from MFE/MAE, OHLC path and conservative stop-first rule", () => {
  const ex = [
    { status: "closed", pnl: 50, direction: "buy", entry: 100, stop: 99, exit: 102, mfe: 3, mae: 0.4, date: "2026-10-01" },
    { status: "closed", pnl: -50, direction: "buy", entry: 100, stop: 99, exit: 99, mfe: 1.2, mae: 1.1, date: "2026-10-02" },
    { status: "closed", pnl: 30, direction: "sell", entry: 100, stop: 101, exit: 98.5, date: "2026-10-03", ohlcPath: [{ high: 100.4, low: 99, open: 100, close: 99.2 }, { high: 99.5, low: 97.8, open: 99, close: 98.5 }] },
  ];
  const w = A.nmV102ExitWhatIf(ex);
  assert.equal(w.n, 3);
  assert.equal(w.base.totalR, 2.5);
  const r = k => w.rows.find(x => x.k === k);
  assert.equal(r(0.5).totalR, 0);      // trade 2 is ambiguous (stop and target both reached) -> counted as -1R
  assert.equal(r(3).totalR, 3.5);
  assert.equal(w.best.k, 3);
  assert.equal(w.reliable, false);
  // journal trades: stop PRICE lives in plannedStopPrice while t.stop / t.stops hold text reasons
  const jr = { status: "closed", pnl: 40, direction: "buy", entry: 100, exit: 102, plannedStopPrice: "99", stop: "behind structure", stops: ["behind structure"], mfe: 2.5, mae: 0.3 };
  assert.equal(A.nmV102ExitWhatIf([jr, jr, jr, jr, jr]).n, 5);
  // invalid trades are ignored: stop on the wrong side, missing excursion data
  assert.equal(A.nmV102ExitWhatIf([{ status: "closed", pnl: 1, direction: "buy", entry: 100, stop: 101, exit: 102, mfe: 1, mae: 1 }, { status: "closed", pnl: 1, direction: "buy", entry: 100, stop: 99, exit: 102 }]).n, 0);
});
test("mental check-in: buckets, inverse stress, readiness threshold", () => {
  const ck = {}, trades = [];
  for (let i = 0; i < 10; i++) {
    const d = "2026-10-" + String(5 + i).padStart(2, "0"), good = i % 2 === 1;
    ck[d] = { mood: good ? 4 : 2, energy: good ? 4 : 2, focus: good ? 5 : 2, stress: good ? 1 : 5, sleep: good ? 8 : 5 };
    trades.push(mk(d, good ? 50 : -30));
  }
  const m = A.nmV102MoodModel(ck, trades);
  assert.equal(m.logged, 10); assert.equal(m.matched, 10); assert.equal(m.ready, true);
  const stress = m.fields.find(f => f.k === "stress");
  assert.equal(stress.buckets.high.days, 5);          // calm days are the "good" bucket
  assert.equal(stress.buckets.high.avgPnl, 50);
  assert.equal(m.insight.diff, 80);
  assert.equal(A.nmV102MoodModel({ "2026-10-05": { mood: 4 } }, trades).ready, false);
  assert.equal(A.nmV102Readiness({}), null);
});
test("review: streak survives an open current period and breaks on a gap", () => {
  const rv = { "week:2026-10-12": { rating: 4 }, "week:2026-10-05": { well: "x" }, "week:2026-09-28": { lesson: "y" } };
  assert.equal(A.nmV102ReviewStreak(rv, "week", "2026-10-19"), 3);
  assert.equal(A.nmV102ReviewStreak(rv, "week", "2026-10-14"), 3);
  assert.equal(A.nmV102ReviewStreak({ ...rv, "week:2026-10-05": {} }, "week", "2026-10-19"), 1);
  assert.equal(A.nmV102ReviewStreak(rv, "month", "2026-10-19"), 0);
  const s = A.nmV102ReviewSnapshot([mk("2026-10-12", 60), mk("2026-10-13", -20, { disciplineMistakes: ["FOMO"] })], { from: "2026-10-12", to: "2026-10-18" });
  assert.equal(s.n, 2); assert.equal(s.bestDay[0], "2026-10-12"); assert.deepEqual([...s.topMistake], ["FOMO", 1]);
});
test("layout migration keeps user order and places new widgets beside neighbours", () => {
  const defaults = ["kpi", "score", "equity", "compare", "trades"];
  assert.deepEqual([...A.nmV102NormalizeLayout(["kpi", "equity", "trades"], defaults)], defaults);
  assert.deepEqual([...A.nmV102NormalizeLayout(["trades", "kpi", "gone"], ["kpi", "score", "equity", "trades"])], ["trades", "kpi", "score", "equity"]);
});

test("integration contract: widgets, psychology card, calendar card, backup-safe storage", () => {
  const layout = html.match(/const NM_DASH_DEFAULT_LAYOUT = \[([^\]]*)\]/)[1];
  ["score", "compare", "exitwhatif", "costs"].forEach(id => {
    assert.ok(layout.includes(`"${id}"`), "layout has " + id);
    assert.ok(html.includes(`id:"${id}"`), "widget " + id);
  });
  assert.ok(html.includes("nmV102NormalizeLayout(x,NM_DASH_DEFAULT_LAYOUT)"));
  assert.ok(!html.includes("RE(NmV102MoodCard, { trades })"));
  assert.ok(html.includes("function NmJournalMentalReadinessField"));
  assert.ok(html.includes("RE(NmV102ReviewCard, { trades, todayStr: todayDateStr })"));
  // user-written data must go through window.storage (covered by gatherAllAppData: keys start with "namello"), never plain localStorage
  assert.ok(/NM_CHECKIN_KEY = "namello_/.test(logic) && /NM_REVIEWS_KEY = "namello_/.test(logic));
  assert.ok(!/localStorage/.test(ui) && !/localStorage/.test(logic));
  assert.ok(ui.includes("window.storage.set(key"));
});

test("English UI: every Persian string in the new code translates without leftover Persian", () => {
  const a = html.indexOf("const EN_UI_PHRASES = {"), e = html.indexOf("/* در حالت English، پیام‌های alert/confirm/prompt");
  assert.ok(a > 0 && e > a);
  const c2 = { console, Object, Map, RegExp, String, Array, Number, JSON };
  vm.createContext(c2);
  vm.runInContext(html.slice(a, e) + "\nthis.tr = nmEnglishTranslateText; this.full = EN_UI_FULL;", c2);
  const lits = new Set();
  for (const m of (logic + ui).matchAll(/"((?:[^"\\\n]|\\.)*)"/g)) if (/[\u0600-\u06ff]/.test(m[1])) lits.add(m[1]);
  assert.ok(lits.size > 60);
  const left = [...lits].filter(x => /[\u0600-\u06ff]/.test(c2.tr(x)));
  assert.deepEqual(left, []);
  const garbled = [...lits].filter(x => x.trim().split(/\s+/).length >= 4 && !(x in c2.full || x.trim() in c2.full));
  assert.deepEqual(garbled, [], "multi-word strings need a full English entry");
  // full-sentence entries are used (not word-by-word garbling)
  assert.equal(c2.tr("نمونه کمتر از ۲۰ معامله است؛ هدف سود پیشنهادی را قطعی فرض نکنید."), "The sample is under 20 trades; do not treat the suggested take-profit as definitive.");
  assert.equal(c2.tr("در این بازه معامله بسته‌شده‌ای ثبت نشده است."), "No closed trades were recorded in this period.");
});
