// Run from the repo root: node --test
// Expected results come from the confirmed examples (IDs) in the user stories doc, not from the code.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAmount, pickCurrency, groupByDay, daySums, defaultRange, reportTotals, isFutureDate, isZero } from "../tools/expenses/logic.js";

const e = (category, amount, entry_date = "2026-12-01", currency = "CNY") => ({ category, amount, entry_date, currency });
const order = new Map([["food", 1], ["transport", 2]]);

test("E1.1 with nothing saved, the currency is CNY", () => {
  assert.equal(pickCurrency(undefined, [{ code: "CNY" }, { code: "USD" }]), "CNY");
});

test("E1.6 an empty or non-number amount is refused with a reason", () => {
  for (const raw of ["", "  ", "abc"]) assert.ok(parseAmount(raw).error, raw);
});

test("E1.7 an amount of 0 is not saved", () => {
  assert.ok(parseAmount("0").error);
});

test("negative amounts are allowed (E3.3, E3.5)", () => {
  assert.deepEqual(parseAmount("-20"), { value: -20 });
});

test("E3.1 days are grouped, newest first", () => {
  const days = groupByDay([e("food", 1, "2026-11-30"), e("food", 2), e("transport", 3)], order);
  assert.deepEqual(days.map((d) => [d.date, d.rows.length]), [["2026-12-01", 2], ["2026-11-30", 1]]);
});

test("E3.2 a day has a separate net per currency, unconverted", () => {
  const sums = daySums([e("food", 50), e("food", 5, "2026-12-01", "USD")]);
  assert.deepEqual(sums.map((s) => [s.currency, s.net]), [["CNY", 50], ["USD", 5]]);
});

test("E4.1 total 100, food 60% listed above transport 40%", () => {
  const r = reportTotals([e("transport", 40), e("food", 60)]);
  assert.equal(r.net, 100);
  assert.deepEqual(r.slices.map(([c, v]) => [c, v / r.absSum]), [["food", 0.6], ["transport", 0.4]]);
});

test("E4.3 no entries gives nothing to chart", () => {
  assert.deepEqual(reportTotals([]).list, []);
});

test("E4.4 the default period is one calendar month back, up to today", () => {
  assert.deepEqual(defaultRange(new Date(2026, 11, 1)), { from: "2026-11-01", to: "2026-12-01" });
});

test("E4.6 total is 40, and transport has a segment: food 75%, transport 25%", () => {
  const r = reportTotals([e("food", 60), e("transport", -20)]);
  assert.equal(r.net, 40);
  // The donut draws every slice, sized by amount ignoring sign; negative ones are shaded.
  assert.deepEqual(r.slices.map(([c, v]) => [c, Math.abs(v) / r.absSum]), [["food", 0.75], ["transport", 0.25]]);
  assert.deepEqual(r.slices.map(([, v]) => v < 0), [false, true]);
});

test("E1.8 a date after today is not allowed", () => {
  assert.equal(isFutureDate("2026-12-02", "2026-12-01"), true);
  assert.equal(isFutureDate("2026-12-01", "2026-12-01"), false);
  assert.equal(isFutureDate("2026-11-30", "2026-12-01"), false);
});

test("E2.4 an edit to 0 is accepted, and a zero row is recognised so it can disappear", () => {
  assert.deepEqual(parseAmount("0", { allowZero: true }), { value: 0 });
  assert.equal(isZero(0), true);
  assert.equal(isZero("0.00"), true);
  assert.equal(isZero(0.01), false);
});

test("E3.3 food 50 plus food -50 adds up to a row that is not listed", () => {
  assert.deepEqual(groupByDay([e("food", 0), e("transport", 3)], order).map((d) => d.rows.map((r) => r.category)), [["transport"]]);
  assert.deepEqual(groupByDay([e("food", 0)], order), []);
});

test("E3.5 a negative amount is listed", () => {
  const [day] = groupByDay([e("transport", -20)], order);
  assert.equal(day.rows[0].amount, -20);
});
