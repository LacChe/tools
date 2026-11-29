// Run from the repo root: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { weightTrend, weightChange } from "../tools/nutrition/stats.js";

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} is not near ${b}`);
const w = (entry_date, weight_kg) => ({ entry_date, weight_kg });

test("the trend seeds from the first weight", () => {
  const t = weightTrend([w("2026-01-01", 80), w("2026-01-02", 70)]);
  assert.equal(t[0].trend_kg, 80);
});

test("each later weight moves the trend a tenth of the way", () => {
  const t = weightTrend([w("2026-01-01", 80), w("2026-01-02", 70)]);
  near(t[1].trend_kg, 79);
});

test("gaps between dates do not change the trend", () => {
  const a = weightTrend([w("2026-01-01", 80), w("2026-01-02", 70)]);
  const b = weightTrend([w("2026-01-01", 80), w("2026-06-30", 70)]);
  near(a[1].trend_kg, b[1].trend_kg);
});

test("each trend point keeps its date and its own weight", () => {
  const t = weightTrend([w("2026-01-01", 80), w("2026-01-02", 70)]);
  assert.deepEqual([t[1].entry_date, t[1].weight_kg], ["2026-01-02", 70]);
});

test("no weights give no trend", () => {
  assert.deepEqual(weightTrend([]), []);
});

test("weightChange is null when no point is old enough", () => {
  const t = weightTrend([w("2026-01-05", 80), w("2026-01-08", 79)]);
  assert.equal(weightChange(t, "2026-01-08", 7), null);
});

test("weightChange is null with no points at all", () => {
  assert.equal(weightChange([], "2026-01-08", 7), null);
});

test("weightChange is null when every point is after the end date", () => {
  const t = weightTrend([w("2026-02-01", 80)]);
  assert.equal(weightChange(t, "2026-01-08", 7), null);
});

test("weightChange compares the trend at the end with the trend a period earlier", () => {
  const t = weightTrend([w("2026-01-01", 80), w("2026-01-08", 70), w("2026-01-09", 70)]);
  // start: last point on or before 2026-01-02 is Jan 1 (80); end: Jan 9
  near(weightChange(t, "2026-01-09", 7), t[2].trend_kg - 80);
});

test("weightChange uses the last point on or before the start date when there is a gap", () => {
  const t = weightTrend([w("2026-01-01", 80), w("2026-01-11", 70)]);
  near(weightChange(t, "2026-01-11", 7), t[1].trend_kg - t[0].trend_kg);
});

test("weightChange ends at the last point on or before the end date", () => {
  const t = weightTrend([w("2026-01-01", 80), w("2026-01-05", 70), w("2026-01-20", 60)]);
  near(weightChange(t, "2026-01-10", 7), t[1].trend_kg - t[0].trend_kg);
});

import { lastDays, daysBetween, dailyPercent } from "../tools/nutrition/stats.js";

const goal = (effective_from, protein = 100, fat = 50, carbs = 200) => ({ effective_from, protein, fat, carbs });
const e = (protein, fat = 0, carbs = 0) => ({ protein, fat, carbs });
const byDate = (obj) => new Map(Object.entries(obj));
const percents = (dates, entries, goals = [goal("2026-01-01")], partial = []) =>
  dailyPercent({ dates, entriesByDate: byDate(entries), goals, incomplete: new Set(partial) }).map((d) => d.percent);

test("lastDays gives the n days before today, oldest first, without today", () => {
  assert.deepEqual(lastDays("2026-03-02", 3), ["2026-02-27", "2026-02-28", "2026-03-01"]);
});

test("daysBetween counts whole days, across months and clock changes", () => {
  assert.equal(daysBetween("2026-03-01", "2026-03-01"), 0);
  assert.equal(daysBetween("2026-02-27", "2026-03-02"), 3);
  assert.equal(daysBetween("2026-03-01", "2026-04-01"), 31);
});

test("a day's percent sums its entries", () => {
  near(percents(["2026-03-01"], { "2026-03-01": [e(100), e(50)] })[0].protein, 1.5);
});

test("a partial day is a gap, and the days around it are not", () => {
  const dates = ["2026-03-01", "2026-03-02", "2026-03-03"];
  const r = percents(dates, Object.fromEntries(dates.map((d) => [d, [e(100)]])), undefined, ["2026-03-02"]);
  assert.deepEqual(r.map((p) => p === null), [false, true, false]);
});

test("a day with no entries, or no goal in force, is a gap", () => {
  const r = percents(["2025-12-31", "2026-03-01", "2026-03-02"], { "2025-12-31": [e(100)], "2026-03-01": [] });
  assert.deepEqual(r, [null, null, null]);
});

test("each day uses the goal in force on that day", () => {
  const r = percents(["2026-03-01", "2026-03-02"], { "2026-03-01": [e(100)], "2026-03-02": [e(100)] },
    [goal("2026-01-01", 100), goal("2026-03-02", 200)]);
  near(r[0].protein, 1);
  near(r[1].protein, 0.5);
});

test("a macro with a goal of 0 is null and the others still count", () => {
  const [p] = percents(["2026-03-01"], { "2026-03-01": [e(100, 10)] }, [goal("2026-01-01", 100, 0, 200)]);
  assert.equal(p.fat, null);
  near(p.protein, 1);
});
