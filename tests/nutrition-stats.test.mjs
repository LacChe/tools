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
