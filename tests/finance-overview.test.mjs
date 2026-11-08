import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const html = fs.readFileSync("index.html", "utf8");
function extractFn(src, name) {
  const i = src.indexOf("function " + name + "(");
  assert.ok(i >= 0, "missing function " + name);
  let depth = 0, j = src.indexOf("{", i);
  for (; j < src.length; j++) { if (src[j] === "{") depth++; else if (src[j] === "}") { depth--; if (depth === 0) break; } }
  return src.slice(i, j + 1);
}
const ctx = { Math, Number, Map, String };
vm.createContext(ctx);
vm.runInContext(extractFn(html, "nmFinanceOverviewModel") + "\nthis.model = nmFinanceOverviewModel;", ctx);

test("Finance overview aggregates closed journal trades by day and computes equity and risk metrics", () => {
  const m = ctx.model([
    {status:"closed",date:"2026-11-01",time:"09:00",pnl:100,pnlPct:1,plannedStopPrice:95},
    {status:"closed",date:"2026-11-02",time:"09:00",pnl:-40,pnlPct:-0.4},
    {status:"closed",date:"2026-11-03",time:"09:00",pnl:-20,pnlPct:-0.2,plannedStopPrice:90},
    {status:"open",date:"2026-11-04",pnl:500},
    {status:"closed",date:"2026-11-03",time:"10:00",pnl:"bad"}
  ],1000);
  assert.equal(m.closed.length,3);
  assert.equal(m.days.length,3);
  assert.equal(m.pnl,40);
  assert.equal(m.avg,40/3);
  assert.equal(m.avgPct,(1-0.4-0.2)/3);
  assert.equal(m.wins,1);
  assert.equal(m.losses,2);
  assert.equal(m.consec,2);
  assert.equal(m.maxConsec,2);
  assert.equal(m.withStops,2);
  assert.equal(m.equity,1040);
  assert.ok(m.maxDd>0);
  assert.ok(m.riskHealth>=0&&m.riskHealth<=100);
});

test("Finance overview does not invent metrics when the Journal is empty", () => {
  const m=ctx.model([],0);
  assert.equal(m.closed.length,0);
  assert.equal(m.avg,null);
  assert.equal(m.avgPct,null);
  assert.equal(m.winRate,null);
  assert.equal(m.maxDd,0);
  assert.equal(m.avgR,null);
  assert.equal(m.riskHealth,0);
});

test("Finance screenshot-style panels appear immediately after Cash Flow", () => {
  const i=html.indexOf("RE(NmCashFlowSection, { accounts, accountTypes, activeAccount");
  const j=html.indexOf("RE(NmCollapsible, { title: \"شاخص‌های مالی\"",i);
  assert.ok(i>=0&&j>i);
  assert.ok(html.slice(i,j).includes("RE(NmFinanceOverview"));
  for(const title of ["ACCOUNT PERFORMANCE","DAILY PNL","RISK HEALTH OVERVIEW"]) assert.ok(html.includes(title));
});

test("Mental Readiness and Psychology share the same persisted check-in key", () => {
  assert.ok(html.includes("function NmJournalMentalReadinessField"));
  assert.ok(html.includes("window.dispatchEvent(new CustomEvent(\"nm-stored-value\""));
  assert.ok(html.includes('e.detail.key === key'));
  assert.ok(html.includes("NM_CHECKIN_KEY"));
});
