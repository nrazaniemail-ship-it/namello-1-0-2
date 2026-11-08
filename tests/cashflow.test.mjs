import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";

const html = fs.readFileSync("index.html", "utf8");
const block = html.slice(html.indexOf("/* NM-CASHFLOW-BEGIN"), html.indexOf("/* NM-CASHFLOW-END */"));
assert.ok(block.length > 1000);
const ctx = { Date, Math, Number, String, Array, Object, Set, Map, JSON, Promise, parseFloat, isFinite };
vm.createContext(ctx);
vm.runInContext(block.slice(0, block.indexOf("async function nmCashFlowReadAll")) + `
this.api = { nmCashFlowModel, nmCashFlowAdd, NM_CF_ERRORS, nmCfRound };`, ctx);
const A = ctx.api;
const tr = (pnl, status = "closed") => ({ status, pnl });

test("cash flow: balance = deposits + P&L − withdrawals, per account, per broker and in total", () => {
  const settings = { A1: { broker: "Exness", startingBalance: 1000 }, A2: { broker: "Exness", startingBalance: 500 }, A3: { broker: "IC Markets", startingBalance: 2000 }, A4: {} };
  const trades = { A1: [tr(100), tr(-30)], A2: [tr(50)], A3: [tr(-200), tr(25)], A4: [] };
  const entries = [
    { account: "A1", type: "withdrawal", amount: 40 }, { account: "A1", type: "deposit", amount: 300 },
    { account: "A3", type: "withdrawal", amount: 100 }, { account: "A9", type: "withdrawal", amount: 999 },   // unknown account is ignored
    { account: "A2", type: "withdrawal", amount: -5 }, { account: "A2", type: "withdrawal", amount: "x" },   // invalid amounts are ignored
  ];
  const m = A.nmCashFlowModel(["A1", "A2", "A3", "A4"], c => settings[c], c => trades[c], entries);
  const r = c => m.rows.find(x => x.code === c);
  assert.deepEqual({ ...r("A1") }, { code: "A1", broker: "Exness", start: 1000, extraDeposits: 300, deposits: 1300, withdrawals: 40, pnl: 70, balance: 1330, trades: 2 });
  assert.equal(r("A2").balance, 550); assert.equal(r("A3").balance, 2000 - 175 - 100); assert.equal(r("A4").balance, 0);
  const b = n => m.brokers.find(x => x.name === n);
  assert.equal(b("Exness").pnl, 120); assert.equal(b("Exness").deposits, 1800); assert.equal(b("Exness").withdrawals, 40); assert.equal(b("Exness").balance, 1880);
  assert.equal(b("IC Markets").pnl, -175); assert.equal(m.brokers[m.brokers.length - 1].name, "", "accounts without a broker are listed last");
  const T = m.total;
  assert.equal(T.pnl, 70 + 50 - 175); assert.equal(T.deposits, 1300 + 500 + 2000); assert.equal(T.withdrawals, 140);
  assert.equal(T.balance, T.deposits + T.pnl - T.withdrawals);
  assert.equal(T.trades, 5);
  assert.ok(Math.abs(T.roiPct - (-55 / 3800 * 100)) < 1e-9);
  assert.equal(m.brokers.reduce((s, x) => s + x.balance, 0), T.balance, "brokers add up to the total");
});
test("cash flow: only closed trades with a numeric P&L count; empty input is safe; rounding to cents", () => {
  const m = A.nmCashFlowModel(["A"], () => ({ startingBalance: 100.005 }), () => [tr(10.111), tr(5, "open"), { status: "closed", pnl: "x" }, null, tr(0.1)], []);
  assert.equal(m.rows[0].trades, 2); assert.equal(m.rows[0].pnl, 10.21); assert.equal(m.rows[0].start, 100.01);
  const e = A.nmCashFlowModel([], () => ({}), () => [], []);
  assert.equal(e.total.balance, 0); assert.equal(e.total.roiPct, null); assert.equal(e.brokers.length, 0);
  assert.equal(A.nmCashFlowModel(["A"], () => ({ startingBalance: 0 }), () => [tr(50)], []).total.roiPct, null, "no deposits → no percentage");
});
test("cash flow: adding a withdrawal/deposit validates the input and keeps newest first", () => {
  const ok = A.nmCashFlowAdd([{ id: "old" }], { account: "A1", type: "withdrawal", amount: "12,5", date: "2026-10-23", note: " rent " });
  assert.equal(ok.error, undefined); assert.equal(ok.entries.length, 2); assert.equal(ok.entries[0].amount, 12.5); assert.equal(ok.entries[0].note, "rent"); assert.equal(ok.entries[1].id, "old");
  const err = f => A.nmCashFlowAdd([], { account: "A1", type: "withdrawal", amount: 5, date: "2026-10-23", ...f }).error;
  assert.equal(err({ account: "" }), "account"); assert.equal(err({ type: "x" }), "type"); assert.equal(err({ amount: 0 }), "amount");
  assert.equal(err({ amount: "-3" }), "amount"); assert.equal(err({ amount: "abc" }), "amount"); assert.equal(err({ date: "23/10/2026" }), "date");
  Object.values(A.NM_CF_ERRORS).forEach(m => assert.ok(m.length > 5));
});

test("account settings are now per account (own entry wins, others inherit the old global settings)", () => {
  assert.ok(html.includes('const [accSettingsMap, setAccSettingsMap] = useState({});') && html.includes("const legacyAccSettingsRef = useRef({ ...DEFAULT_ACC_SETTINGS });"));
  assert.ok(html.includes('const st = { ...DEFAULT_ACC_SETTINGS, ...legacyAccSettingsRef.current, ...((activeAccount && accSettingsMap[activeAccount]) || {}) };'));
  assert.ok(html.includes('const map = { ...accSettingsMapRef.current, [code]: next };') && html.includes('window.storage.set("namello_settings_by_account_v1", JSON.stringify(map))'));
  assert.ok(html.includes('await window.storage.get("namello_settings_by_account_v1")'));
  assert.ok(/NM_ACC_SETTINGS_MAP_KEY = "namello_/.test(block) && /NM_CASHFLOW_KEY = "namello_/.test(block), "stored under namello_* keys so backups include them");
});
test("journal settings: «تنظیمات حساب» is one section (daily loss cap + Prop Firm merged in), then the risk calculator, then the custom inputs", () => {
  const i = html.indexOf('showAccSettings && (React.createElement("div", { className: "fixed inset-0 z-50 flex items-end"');
  const m = html.slice(i, i + 40000);
  const iAcc = m.indexOf('RE(NmCollapsible, { title: "تنظیمات حساب"'), iCalc = m.indexOf("RE(NmRiskCalcCard"), iCf = m.indexOf("RE(NmCustomFieldsManager");
  assert.ok(iAcc > 0 && iAcc < iCalc && iCalc < iCf, "order: account settings, risk calculator, custom inputs");
  assert.ok(m.slice(iAcc, iAcc + 300).includes("defaultOpen: true"));
  const section = m.slice(iAcc, iCalc);
  assert.ok(section.includes('label: "کارگزار"') && section.includes("saveAccSettings"), "from the broker box to the save button");
  assert.ok(section.includes("موجودی اولیه") && /حداقل حجم/.test(section) && /حداکثر حجم/.test(section));
  const iLim = section.indexOf("RE(NmAccDailyLimits"), iLot = section.indexOf("قانون حجم (سفارشی و قابل ویرایش)"), iProp = section.indexOf("RE(NmPropFirmCard"), iSave = section.indexOf("saveAccSettings");
  assert.ok(iLim > 0 && iLim < iLot && iLot < iProp && iProp < iSave, "daily loss cap, lot rule, Prop Firm, then the save button");
  assert.ok(!section.includes('"سقف ضرر روزانه ($, ۰=خاموش)"'), "no second daily-loss-cap field next to the merged one");
  assert.ok(section.slice(iSave, iSave + 400).includes("nm-final-save-btn"), "save button is the light-yellow style");
});
test("account settings: no duplicated parameters between the account, daily-loss and Prop Firm settings", () => {
  const a = html.indexOf("function NmPropFirmCard("), b = html.indexOf("\n}\n", a);
  const prop = html.slice(a, b);
  assert.ok(!prop.includes('"سرمایه شروع"') && !prop.includes('"حد ضرر روزانه %"'), "Prop Firm reads the starting balance and the daily cap from the account settings");
  assert.ok(prop.includes("form.startingBalance") && prop.includes("g.dailyLossCapMode"));
  const c = vm.createContext({ NM_RISK_DEFAULT: { enabled: false, capMode: "pct", capPct: 2, capUsd: 200, maxTrades: 0, maxConsecLosses: 0, warnAt: 80, notify: true } });
  vm.runInContext(html.slice(html.indexOf("function nmAccGuardFields"), html.indexOf("function nmAccGuardCfg")) + "\n" + html.slice(html.indexOf("function nmAccDailyCapUsd"), html.indexOf("function nmAccPropFields")) + "\nthis.g = nmAccGuardFields; this.cap = nmAccDailyCapUsd;", c);
  const legacy = c.g({ dailyLossCap: 150 }, null);
  assert.equal(legacy.dailyLossCapMode, "usd"); assert.equal(legacy.dailyLossCap, 150); assert.equal(legacy.guardEnabled, true, "an account that already had a $ cap keeps its alarm");
  const fresh = c.g({}, null);
  assert.equal(fresh.guardEnabled, false); assert.equal(c.cap(fresh, 1000), 20);
  assert.equal(c.cap({ dailyLossCapMode: "usd", dailyLossCap: "75", dailyLossCapPct: 5 }, 1000), 75);
  assert.equal(c.cap({ dailyLossCapMode: "pct", dailyLossCap: 75, dailyLossCapPct: 5 }, 1000), 50);
});
test("finance layer + exports: cash flow section is wired", () => {
  assert.ok(html.includes("RE(NmCashFlowSection, { accounts, accountTypes, activeAccount, accSettings, trades, onOpenSettings: () => setShowAccSettings(true) })"));
  assert.ok(html.includes('title: "جریان نقدینگی"'));
  const extra = html.slice(html.indexOf("async function nmExtraExportSections"), html.indexOf("const NmVisionIcon"));
  assert.ok(extra.includes('name: "جریان نقدینگی"') && extra.includes('name: "تراکنش‌های نقدینگی"') && extra.includes("برآیند همه کارگزارها"));
  [...extra.matchAll(/name: "([^"]+)"/g)].forEach(m => assert.ok(m[1].length <= 31, m[1]));
});

test("settings: «دفترچه راهنما» box sits right after the template box and covers every layer; strategy rows wrap long text", () => {
  const iTpl = html.indexOf('" ذخیره تنظیمات فعلی")))))),'), iGuide = html.indexOf("RE(NmUserGuideCard, null),"), iLic = html.indexOf("RE(NmLicensePanelCard, null),", iTpl);
  assert.ok(iTpl > 0 && iTpl < iGuide && iGuide < iLic, "guide comes after «قالب» and before the license/appearance boxes");
  const g = html.slice(html.indexOf("const NM_USER_GUIDE_FA"), html.indexOf("const NM_USER_GUIDE_EN"));
  for (const t of ["ژورنال", "نشست‌ها", "اخبار", "داشبورد", "ارزیابی بازار", "تقویم", "سیستم‌ها", "چشم‌انداز", "خروجی جامع", "کتابخانه", "تنظیمات", "درباره برنامه"]) assert.ok(g.includes(`t: "${t}"`), t);
  assert.ok(!g.includes('t: "امروز"') && !g.includes('t: "مالی"'), "retired Today and standalone Finance layers must not appear in the guide");
  assert.ok(g.includes("مدیریت مالی"), "Dashboard guide must cover the integrated Financial Management section");
  assert.ok(html.includes('title: "دفترچه راهنما"') && html.includes("NmCollapsible"));
  const row = html.slice(html.indexOf("strategies.map((s, i) =>"), html.indexOf("strategies.map((s, i) =>") + 2500);
  assert.ok(row.includes('className: "flex-1", style: { minWidth: 0 }') && row.includes("items-start"), "strategy text column may shrink so long text wraps instead of being clipped");
});
