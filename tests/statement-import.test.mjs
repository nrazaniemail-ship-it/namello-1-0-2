import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";
import * as XLSX from "xlsx";
const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const start = html.indexOf("const STATEMENT_COLUMN_KEYWORDS = {");
const end = html.indexOf("function groupProfitability(trades, keyFn)", start);
assert.ok(start >= 0 && end > start, "statement parser block must exist in index.html");
const parser = html.slice(start, end) + "\nglobalThis.statementParser = { normalizeStatementRows, mapStatementColumns, parseBrokerDateTime, nmParseStatementNumber, nmStatementDedupKey, nmDecodeStatementText, parseStatementHtml, parseStatementSheet };";
const context = { pad2Str: n => String(n).padStart(2, "0"), TextDecoder, XLSX };
vm.runInNewContext(parser, context);
const p = context.statementParser;
const mtRows = [["Ticket","Open Time","Type","Volume","Symbol","Open Price","Close Time","Close Price","Commission","Swap","Profit"],["101","2026.01.15 10:23:45","buy","0.10","EURUSD","1.0800","2026.01.15 11:00:00","1.0810","-2","1","10"]];
test("MT4/MT5 gross profit includes commission and swap exactly once", () => {
 const trades = p.normalizeStatementRows(mtRows);
 assert.equal(trades.length, 1); assert.equal(trades[0].pnl, 9); assert.equal(trades[0].date, "2026-01-15"); assert.equal(trades[0].direction, "buy");
});
test("net P/L is not adjusted by commission and swap a second time", () => {
 const rows = [["Trade ID","Date/Time","Side","Quantity","Symbol","T. Price","Close Time","Close Price","Commission","Swap","Net P/L"],["x1","2026-01-15 10:00","short","2","GBPUSD","1.2500","2026-01-15 10:30","1.2490","-3","1","7"]];
 const trades = p.normalizeStatementRows(rows);
 assert.equal(trades.length, 1); assert.equal(trades[0].pnl, 7); assert.equal(trades[0].direction, "sell");
});
test("localized numeric formats are normalized", () => {
 assert.equal(p.nmParseStatementNumber("1,234.56"), 1234.56);
 assert.equal(p.nmParseStatementNumber("1.234,56"), 1234.56);
 assert.equal(p.nmParseStatementNumber("(1 234,50)"), -1234.5);
});
test("day-first dotted dates and unambiguous slash dates are parsed", () => {
 assert.equal(p.parseBrokerDateTime("15.01.2026 09:05").date, "2026-01-15");
 assert.equal(p.parseBrokerDateTime("01/15/2026 09:05").date, "2026-01-15");
});
test("no-ticket imports get a stable fingerprint for repeat-import protection", () => {
 const trade = { date:"2026-01-15", time:"10:00", pair:"EURUSD", direction:"buy", lot:"0.1", entry:"1.1", exit:"1.2", pnl:10 };
 assert.equal(p.nmStatementDedupKey(trade), p.nmStatementDedupKey({ ...trade }));
});
test("real CSV input is parsed through the XLSX sheet reader", () => {
 const csv = "Ticket,Open Time,Type,Volume,Symbol,Open Price,Close Time,Close Price,Commission,Swap,Profit\n202,2026.01.17 10:00,buy,0.2,USDJPY,150.10,2026.01.17 10:20,150.20,-1,0,5";
 const buf = new TextEncoder().encode(csv).buffer;
 const trades = p.parseStatementSheet(buf);
 assert.equal(trades.length, 1); assert.equal(trades[0].ticket, "202"); assert.equal(trades[0].pnl, 4);
});
test("real XLSX and legacy XLS workbooks are parsed", () => {
 const rows = [["Ticket","Open Time","Type","Volume","Symbol","Open Price","Close Time","Close Price","Commission","Swap","Profit"],["203","2026.01.17 10:00","sell","0.2","USDJPY","150.20","2026.01.17 10:20","150.10","-1","0","5"]];
 const wb = XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Trades");
 for (const bookType of ["xlsx", "biff8"]) {
  const bytes = XLSX.write(wb, { bookType, type: "array" });
  const buf = bytes instanceof ArrayBuffer ? bytes : bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const trades = p.parseStatementSheet(buf);
  assert.equal(trades.length, 1, bookType); assert.equal(trades[0].ticket, "203", bookType); assert.equal(trades[0].pnl, 4, bookType);
 }
});
test("MetaTrader HTML table reader extracts the normalized trade shape", () => {
 const rows = [["Ticket","Open Time","Type","Volume","Symbol","Open Price","Close Time","Close Price","Commission","Swap","Profit"],["303","2026.01.18 08:00","sell","0.3","XAUUSD","2700","2026.01.18 08:30","2698","-2","0","12"]];
 context.DOMParser = class {
  parseFromString() {
   return { querySelectorAll: () => [{ querySelectorAll: () => rows.map(row => ({ querySelectorAll: () => row.map(value => ({ textContent:String(value) })) })) }] };
  }
 };
 const trades = p.parseStatementHtml("<table></table>");
 assert.equal(trades.length, 1); assert.equal(trades[0].ticket, "303"); assert.equal(trades[0].direction, "sell"); assert.equal(trades[0].pnl, 10);
});
test("TradingView Date and time header and Net P&L are mapped; percentage/cumulative columns are ignored", () => {
 const rows = [["Date and time","Type","Symbol","Position size (qty)","Price","Net P&L","Net P&L %","Cumulative P&L"],["2026-02-03 14:25","Buy","NASDAQ:AAPL","2","185.25","12.50","0.34","98.25"]];
 const trades = p.normalizeStatementRows(rows);
 assert.equal(trades.length, 1); assert.equal(trades[0].date, "2026-02-03"); assert.equal(trades[0].time, "14:25"); assert.equal(trades[0].direction, "buy"); assert.equal(trades[0].pnl, 12.5); assert.equal(trades[0].lot, "2");
});
test("date parser rejects impossible calendar dates and invalid clock times", () => {
 assert.equal(p.parseBrokerDateTime("2026-02-30 10:00"), null);
 assert.equal(p.parseBrokerDateTime("2026-01-15 25:61"), null);
});
test("MT5 UTF-16LE statement text is decoded correctly", () => {
 const value = "Ticket\tType\tSymbol";
 const bytes = new Uint8Array(2 + value.length * 2);
 bytes[0] = 0xff; bytes[1] = 0xfe;
 for (let i = 0; i < value.length; i++) { bytes[2 + i*2] = value.charCodeAt(i); bytes[3 + i*2] = 0; }
 assert.equal(p.nmDecodeStatementText(bytes.buffer), value);
});
test("TradingView net result is preferred over cumulative and percentage P/L", () => {
 const cols = p.mapStatementColumns(["Symbol","Type","Profit","Net P&L","Net P&L %","Cumulative P&L"]);
 assert.equal(cols.profit, 3); assert.equal(cols.profitIsNet, true);
});
