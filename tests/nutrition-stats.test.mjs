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

import { lastDays, qualifyingDays, averagePercent, hitRate, dailyPercent, calendarStrip } from "../tools/nutrition/stats.js";

const goal = (effective_from, protein = 100, fat = 50, carbs = 200) => ({ effective_from, protein, fat, carbs });
const e = (protein, fat = 0, carbs = 0) => ({ protein, fat, carbs });
const byDate = (obj) => new Map(Object.entries(obj));

test("lastDays gives the n days before today, oldest first, without today", () => {
  assert.deepEqual(lastDays("2026-03-02", 3), ["2026-02-27", "2026-02-28", "2026-03-01"]);
});

test("today never qualifies, because lastDays leaves it out", () => {
  const entriesByDate = byDate({ "2026-03-02": [e(100)], "2026-03-01": [e(100)] });
  const days = qualifyingDays({ dates: lastDays("2026-03-02", 7), entriesByDate, incomplete: new Set() });
  assert.deepEqual(days, ["2026-03-01"]);
});

test("a day marked incomplete does not qualify", () => {
  const entriesByDate = byDate({ "2026-03-01": [e(100)], "2026-03-02": [e(100)] });
  const days = qualifyingDays({ dates: ["2026-03-01", "2026-03-02"], entriesByDate, incomplete: new Set(["2026-03-01"]) });
  assert.deepEqual(days, ["2026-03-02"]);
});

test("a day with no entries does not qualify", () => {
  const entriesByDate = byDate({ "2026-03-01": [], "2026-03-02": [e(1)] });
  const days = qualifyingDays({ dates: ["2026-03-01", "2026-03-02", "2026-03-03"], entriesByDate, incomplete: new Set() });
  assert.deepEqual(days, ["2026-03-02"]);
});

test("the average is the mean of each day's percent", () => {
  const entriesByDate = byDate({ "2026-03-01": [e(50)], "2026-03-02": [e(100), e(50)] });
  const r = averagePercent({ days: ["2026-03-01", "2026-03-02"], entriesByDate, goals: [goal("2026-01-01")] });
  assert.equal(r.days, 2);
  near(r.percent.protein, 1); // (0.5 + 1.5) / 2
});

test("each day uses the goal in force on that day", () => {
  const goals = [goal("2026-01-01", 100), goal("2026-03-02", 200)];
  const entriesByDate = byDate({ "2026-03-01": [e(100)], "2026-03-02": [e(100)] });
  const r = averagePercent({ days: ["2026-03-01", "2026-03-02"], entriesByDate, goals });
  near(r.percent.protein, 0.75); // 100/100 and 100/200
});

test("a goal change does not alter an older day's percent", () => {
  const entriesByDate = byDate({ "2026-03-01": [e(100)] });
  const before = averagePercent({ days: ["2026-03-01"], entriesByDate, goals: [goal("2026-01-01", 100)] });
  const after = averagePercent({ days: ["2026-03-01"], entriesByDate, goals: [goal("2026-01-01", 100), goal("2026-03-02", 400)] });
  assert.equal(after.percent.protein, before.percent.protein);
});

test("a period with no qualifying days has a null percent", () => {
  assert.deepEqual(averagePercent({ days: [], entriesByDate: new Map(), goals: [goal("2026-01-01")] }), { days: 0, percent: null });
});

test("days with no goal in force are left out of the average", () => {
  const entriesByDate = byDate({ "2025-12-31": [e(500)], "2026-01-02": [e(100)] });
  const r = averagePercent({ days: ["2025-12-31", "2026-01-02"], entriesByDate, goals: [goal("2026-01-01")] });
  assert.equal(r.days, 1);
  near(r.percent.protein, 1);
});

test("a macro with a goal of 0 has a null average and the others still count", () => {
  const entriesByDate = byDate({ "2026-03-01": [e(100, 10)] });
  const r = averagePercent({ days: ["2026-03-01"], entriesByDate, goals: [goal("2026-01-01", 100, 0, 200)] });
  assert.equal(r.percent.fat, null);
  near(r.percent.protein, 1);
});

test("the hit rate counts days inside the band, edges included", () => {
  const days = ["2026-03-01", "2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05"];
  const entriesByDate = byDate({
    "2026-03-01": [e(90)], "2026-03-02": [e(110)], "2026-03-03": [e(89)], "2026-03-04": [e(111)], "2026-03-05": [e(100)],
  });
  const r = hitRate({ days, entriesByDate, goals: [goal("2026-01-01")] });
  assert.deepEqual(r.protein, { hit: 3, total: 5 });
});

test("the hit rate total leaves out days with no goal", () => {
  const entriesByDate = byDate({ "2025-12-31": [e(100)], "2026-01-02": [e(100)] });
  const r = hitRate({ days: ["2025-12-31", "2026-01-02"], entriesByDate, goals: [goal("2026-01-01")] });
  assert.deepEqual(r.protein, { hit: 1, total: 1 });
});

test("dailyPercent leaves a gap for a day with no entries", () => {
  const entriesByDate = byDate({ "2026-03-02": [e(50)] });
  const r = dailyPercent({ dates: ["2026-03-01", "2026-03-02"], entriesByDate, goals: [goal("2026-01-01")] });
  assert.equal(r[0].percent, null);
  near(r[1].percent.protein, 0.5);
});

test("the calendar strip tells empty, logged and incomplete days apart", () => {
  const entriesByDate = byDate({ "2026-03-02": [e(1)], "2026-03-03": [e(1)] });
  const r = calendarStrip({ dates: ["2026-03-01", "2026-03-02", "2026-03-03"], entriesByDate, incomplete: new Set(["2026-03-03"]) });
  assert.deepEqual(r.map((x) => x.state), ["empty", "logged", "incomplete"]);
});
