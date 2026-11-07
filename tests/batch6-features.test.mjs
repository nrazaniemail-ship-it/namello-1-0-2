import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const html = fs.readFileSync("index.html", "utf8");
function extractFn(src, name) {
  const i = src.indexOf("function " + name + "(");
  assert.ok(i >= 0, "missing " + name);
  let d = 0, j = src.indexOf("{", src.indexOf(")", i));
  for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}") { d--; if (d === 0) break; } }
  return src.slice(i, j + 1);
}

test("language: Persian is the default (html tag, state, boot script); an explicit English choice still wins", () => {
  assert.ok(html.startsWith('<!DOCTYPE html>\n<html lang="fa" dir="rtl">'));
  assert.ok(html.includes('const [appLanguage, setAppLanguage] = useState("fa");') && !html.includes('const [appLanguage, setAppLanguage] = useState("en");'));
  assert.ok(html.includes("if (localStorage.getItem('ns_namello_app_language_v1') === 'en') { d.setAttribute('lang', 'en'); d.setAttribute('dir', 'ltr'); }"));
  assert.ok(html.includes('if (r && (r.value === "fa" || r.value === "en"))\n                    setAppLanguage(r.value);'), "a stored language is still restored");
  assert.ok(html.includes('document.documentElement.dir = appLanguage === "en" ? "ltr" : "rtl";'));
  assert.ok(fs.readFileSync("widget.html", "utf8").includes('=== "en" ? "en" : "fa"'), "widget already defaults to Persian");
});

test("cash flow: tinted broker box, one P&L column (last) coloured green/red, no duplicate P&L", () => {
  const c = html.slice(html.indexOf("function NmCashFlowSection"), html.indexOf("/* NM-CASHFLOW-END */"));
  const cols = c.slice(c.indexOf("const cols = x =>"), c.indexOf("const accRow"));
  const order = ["واریز", "برداشت", "موجودی", "سود و زیان"].map(k => cols.indexOf('["' + k + '"'));
  assert.ok(order.every(i => i > 0) && order.every((v, i) => !i || v > order[i - 1]), "deposits | withdrawals | balance | P&L (last)");
  assert.ok(cols.includes('x.pnl > 0 ? "#34D399" : x.pnl < 0 ? "#F87171" : null') && cols.includes("nmV102Sgn(x.pnl)"));
  assert.equal((c.match(/\["سود و زیان"/g) || []).length, 1, "the P&L label exists only once");
  const acc = c.slice(c.indexOf("const accRow"), c.indexOf("const seg ="));
  assert.ok(!acc.includes("nmV102Sgn(r.pnl)") && acc.includes("cols(r)"), "account rows use the shared columns, no extra P&L in the header");
  const broker = c.slice(c.indexOf("model.brokers.map"), c.indexOf('RE("div", { className: "text-[9px] leading-5 mb-3"'));
  assert.ok(broker.includes("color-mix(in srgb, var(--accent-gold) 13%, var(--bg-card))") && broker.includes("cols(b)"), "broker summary row sits in a differently coloured box");
});

test("finance: «شاخص‌های مالی» collapsible wraps exactly what sits between the cash flow and the risk calculator", () => {
  const i = html.indexOf("RE(NmCashFlowSection, { accounts, accountTypes, activeAccount");
  const seg = html.slice(i, i + 12000);
  const iBox = seg.indexOf('RE(NmCollapsible, { title: "شاخص‌های مالی"'), iRisk = seg.indexOf('"Account Growth Chart"');
  assert.ok(iBox > 0 && iBox < iRisk);
  const box = seg.slice(iBox, iRisk);
  assert.ok(box.includes("defaultOpen: true") && box.includes('"daily", "weekly", "monthly"') && box.includes("finMetrics.riskOfRuin === null"), "period buttons, stats and the risk-of-ruin note are inside");
  assert.ok(!box.includes("NmRiskCalcCard") && !box.includes("NmCashFlowSection"), "cash flow and the risk calculator stay outside");
  const fin = html.slice(i, html.indexOf("Account Growth Chart", i) + 50);
  assert.ok(!fin.includes("NmRiskCalcCard") && !fin.includes("NmRiskGuardCard") && !fin.includes("NmPropFirmCard"), "risk calculator / daily loss cap / Prop Firm no longer live in the finance layer");
});

const nav = {}; vm.createContext(nav);
vm.runInContext(extractFn(html, "nmSwapNavItems") + "\nthis.f = nmSwapNavItems;", nav);
test("layers: Journal and Dashboard swapped places (default order + one-time migration of a saved order)", () => {
  const D = html.match(/const NM_DEFAULT_NAV_ORDER = (\[[^\]]*\]);/)[1].replace(/\s+,/g, ",");
  const order = JSON.parse(D);
  assert.deepEqual(order.slice(0, 5), ["today", "journal", "live", "news", "dashboard"]);
  assert.deepEqual([...nav.f(["today", "dashboard", "live", "journal", "x"], "dashboard", "journal")], ["today", "journal", "live", "dashboard", "x"]);
  assert.deepEqual([...nav.f(["a", "b"], "dashboard", "journal")], ["a", "b"], "missing items leave the order alone");
  assert.ok(html.includes('if (!localStorage.getItem("ns_namello_nav_swap_v1")) {') && html.includes('order = nmSwapNavItems(order, "dashboard", "journal")'), "applied once to saved orders (device-local flag)");
  assert.ok(html.includes('if (v) { order = nmSwapNavItems'), "a fresh install just uses the new default");
});

test("backup: automatic backup repeats daily by default (also for the previous 6-hour default and the Android offer)", () => {
  assert.ok(html.includes("const NM_BK_DEFAULT = { auto: false, intervalMin: 1440,"));
  const meta = html.slice(html.indexOf("async function nmBkLoadMeta"), html.indexOf("async function nmBkLoadMeta") + 700);
  assert.ok(meta.includes("m.intervalMin === 360 && !m.dailyDefaultApplied") && meta.includes("m.intervalMin = 1440"));
  assert.ok(html.includes("{ auto: true, lastAutoAt: 0 }") && !html.includes("meta.intervalMin === NM_BK_DEFAULT.intervalMin ? 10080"), "no weekly override when turning it on");
  assert.ok(html.includes("پشتیبان خودکار روزانه فعال شود؟") && html.includes("intervalMin: 1440, lastAutoAt: 0, weeklyOffered: true"));
  assert.ok(!/پشتیبان خودکار هفتگی فعال شود/.test(html.slice(1500000)), "no weekly wording left in the app code");
  assert.ok(html.includes("{ value: 1440,") || /1440/.test(html.slice(html.indexOf("NM_BK_INTERVALS"), html.indexOf("NM_BK_INTERVALS") + 400)), "daily is one of the offered intervals");
});

test("English UI: the new strings translate cleanly", () => {
  const a = html.indexOf("const EN_UI_PHRASES = {"), e = html.indexOf("/* در حالت English، پیام‌های alert/confirm/prompt");
  const c2 = { console, Object, Map, RegExp, String, Array, Number, JSON }; vm.createContext(c2);
  vm.runInContext(html.slice(a, e) + "\nthis.tr = nmEnglishTranslateText;", c2);
  assert.equal(c2.tr("شاخص‌های مالی"), "Financial Indicators");
  assert.equal(c2.tr("پشتیبان خودکار روزانه فعال شد."), "Automatic daily backup enabled.");
  assert.ok(c2.tr("بازه، آمار عملکرد مالی و ریسک ورشکستگی").startsWith("Period, financial performance"));
});
