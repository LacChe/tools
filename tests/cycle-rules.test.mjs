// Run from the repo root: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { analyse, findPeriods } from "../tools/cycle/rules.js";
import { addDays } from "../shared/dates.js";

// log(["2026-01-01", "medium", "mild"], ...) -> the Map the app keeps
const log = (...rows) => new Map(rows.map(([date, flow, pain = null]) => [date, { v: 1, date, flow, pain, note: "" }]));
const period = (start, length = 5) => Array.from({ length }, (_, i) => [addDays(start, i), "medium"]);
// Periods starting at 2026-01-01, then after each of the given cycle lengths.
const history = (...lengths) => {
  let start = "2026-01-01";
  const rows = period(start);
  for (const n of lengths) { start = addDays(start, n); rows.push(...period(start)); }
  return { entries: log(...rows), lastStart: start };
};
const starts = (entries, today = "2026-12-31") => findPeriods(entries, today).map((p) => p.start);

test("unlogged days inside a period do not split it", () => {
  const p = findPeriods(log(["2026-03-01", "heavy"], ["2026-03-04", "light"], ["2026-03-05", "light"]), "2026-03-30");
  assert.deepEqual(p, [{ start: "2026-03-01", end: "2026-03-05", length: 5 }]);
});

test("C1.1 every flow but none is a period day, spotting included", () => {
  for (const flow of ["spotting", "light", "medium", "heavy"]) {
    assert.deepEqual(starts(log(["2026-03-01", flow])), ["2026-03-01"], flow);
  }
  assert.deepEqual(starts(log(["2026-03-01", "none"])), []);
});

test("C1.2 spotting starts a period and extends one", () => {
  const p = findPeriods(log(["2026-03-01", "spotting"], ["2026-03-02", "medium"], ["2026-03-03", "spotting"], ["2026-03-20", "spotting"]), "2026-03-30");
  assert.deepEqual(p, [{ start: "2026-03-01", end: "2026-03-03", length: 3 }, { start: "2026-03-20", end: "2026-03-20", length: 1 }]);
});

test("C1.3 up to 2 unlogged days between period days stay one period; 3 or more start a new one 10+ days on", () => {
  assert.deepEqual(starts(log(["2026-03-01", "medium"], ["2026-03-04", "medium"])), ["2026-03-01"]); // 2 unlogged days between
  assert.equal(findPeriods(log(["2026-03-01", "medium"], ["2026-03-04", "medium"]), "2026-03-30")[0].end, "2026-03-04");
  assert.deepEqual(starts(log(["2026-03-01", "medium"], ["2026-03-14", "medium"])), ["2026-03-01", "2026-03-14"]);
});

test("C1.4 a day less than 10 days after the last start never starts a new period", () => {
  assert.deepEqual(starts(log(["2026-03-01", "medium"], ["2026-03-02", "medium"], ["2026-03-08", "medium"])), ["2026-03-01"]);
  const p = findPeriods(log(["2026-03-01", "medium"], ["2026-03-02", "medium"], ["2026-03-08", "medium"]), "2026-03-30");
  assert.deepEqual(p, [{ start: "2026-03-01", end: "2026-03-08", length: 8 }]); // it joins the old period
});

test("C2.7 the start day is cycle day 1", () => {
  const { entries, lastStart } = history();
  assert.equal(analyse(entries, addDays(lastStart, 5)).cycleDay, 6);
  assert.equal(analyse(entries, lastStart).cycleDay, 1);
});

test("C2.8 under 2 completed cycles: no statistics, average 28", () => {
  const { entries, lastStart } = history(31);
  const a = analyse(entries, addDays(lastStart, 3));
  assert.deepEqual([a.cycleStats, a.periodStats, a.cycleLength], [null, null, 28]);
});

// Periods of the given lengths (days), starting 30 days apart.
const periods = (...lengths) => log(...lengths.flatMap((n, i) => period(addDays("2026-01-01", i * 30), n)));

test("C3.1 period length is the rounded average, with the shortest and longest", () => {
  const a = analyse(periods(5, 6, 7), "2026-06-01");
  assert.equal(a.periodLength, 6);
  assert.deepEqual(a.periodStats, { last: 7, min: 5, max: 7 });
  assert.equal(analyse(periods(5, 6, 6), "2026-06-01").periodLength, 6); // 5.67 rounds up
});

test("C3.2 only one period, still going: its length so far", () => {
  const e = log(...period("2026-03-01", 3));
  assert.equal(analyse(e, "2026-03-03").periodLength, 3);
});

test("C4.1 the typical flow of a day is the middle value; with two values the higher", () => {
  const rows = [["2026-01-01", "heavy"], ["2026-01-31", "heavy"], ["2026-03-02", "medium"], ["2026-04-01", "light"]];
  assert.equal(analyse(log(...rows), "2026-06-01").typical[0].flow, "heavy"); // heavy, heavy, medium: the middle value is heavy
  assert.equal(analyse(log(["2026-01-01", "heavy"], ["2026-01-31", "medium"], ["2026-03-02", "light"]), "2026-06-01").typical[0].flow, "medium");
  assert.equal(analyse(log(["2026-01-01", "heavy"], ["2026-01-31", "medium"]), "2026-06-01").typical[0].flow, "heavy"); // tie: higher
});

test("C4.2 a typical day nothing was logged on has no flow and no pain", () => {
  const rows = [];
  for (const start of ["2026-01-01", "2026-01-31", "2026-03-02"]) {
    for (const d of [0, 1, 3, 4]) rows.push([addDays(start, d), "medium"]); // day 3 of each period is unlogged
  }
  const a = analyse(log(...rows), "2026-06-01");
  assert.equal(a.typical.length, 5);
  assert.deepEqual(a.typical[2], { flow: null, pain: null });
  assert.equal(a.typical[3].flow, "medium");
});

test("C4.3 typical pain is the middle of the days that have pain; empty pain is skipped", () => {
  const rows = [["2026-01-01", "medium", "severe"], ["2026-01-31", "medium", null], ["2026-03-02", "medium", "mild"], ["2026-04-01", "medium", "severe"]];
  assert.equal(analyse(log(...rows), "2026-06-01").typical[0].pain, "severe"); // mild, severe, severe
  assert.equal(analyse(log(["2026-01-01", "medium"], ["2026-01-31", "medium"], ["2026-03-02", "medium"]), "2026-06-01").typical[0].pain, null);
});

test("a new period needs 10 days since the last start", () => {
  assert.deepEqual(starts(log(["2026-03-01", "medium"], ["2026-03-10", "medium"])), ["2026-03-01"]);
  assert.deepEqual(starts(log(["2026-03-01", "medium"], ["2026-03-11", "medium"])), ["2026-03-01", "2026-03-11"]);
});

test("long cycles count", () => {
  const { entries, lastStart } = history(28, 75);
  const a = analyse(entries, addDays(lastStart, 10));
  assert.deepEqual(a.cycleStats, { last: 75, min: 28, max: 75 });
});

test("no entries: 28 days, no forecast, no cycle day", () => {
  const a = analyse(new Map(), "2026-03-01");
  assert.deepEqual([a.cycleLength, a.forecast, a.cycleDay, a.enough, a.typical], [28, null, null, false, []]);
});

test("0 and 1 completed cycles: a single date 28 days on", () => {
  for (const { entries, lastStart } of [history(), history(33)]) {
    const a = analyse(entries, addDays(lastStart, 6));
    assert.deepEqual(a.forecast, { earliest: addDays(lastStart, 28), latest: addDays(lastStart, 28) });
    assert.deepEqual([a.cycleLength, a.enough, a.cycleStats, a.cycleDay], [28, false, null, 7]);
  }
});

test("2 completed cycles: a range, hidden once today is past it", () => {
  const { entries, lastStart } = history(27, 31);
  const range = { earliest: addDays(lastStart, 27), latest: addDays(lastStart, 31) };
  assert.deepEqual(analyse(entries, range.latest).forecast, range);
  assert.equal(analyse(entries, addDays(range.latest, 1)).forecast, null);
  assert.equal(analyse(entries, range.latest).cycleLength, 29);
});

test("7 completed cycles: only the last 6 count", () => {
  const { entries, lastStart } = history(60, 28, 29, 30, 28, 29, 30);
  const a = analyse(entries, addDays(lastStart, 8));
  assert.equal(a.cycles.length, 7);
  assert.deepEqual(a.cycleStats, { last: 30, min: 28, max: 30 });
  assert.equal(a.cycleLength, 29);
});

test("a period still going is left out of period figures", () => {
  const { entries, lastStart } = history(28, 28);
  for (let i = 2; i < 5; i++) entries.delete(addDays(lastStart, i));
  assert.equal(analyse(entries, addDays(lastStart, 1)).periodStats.last, 5);
  assert.equal(analyse(entries, addDays(lastStart, 8)).periodStats.last, 2);
});

test("future days are ignored", () => {
  assert.deepEqual(starts(log(["2026-03-20", "medium"]), "2026-03-01"), []);
});
