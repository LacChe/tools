// Expected results come from the confirmed examples (IDs) in the user stories doc, not from the code.
import { test } from "node:test";
import assert from "node:assert/strict";
import { units } from "../tools/exercise/common.js";
import {
  isListed, daySummary, buildSeries, trend, rangeFrom, formMode, filterRoutines, filterCatalog,
  checkRoutine, checkExercise, findNameClash, parentChoices, canBeVariant, withoutExercise, routinesUsing,
} from "../tools/exercise/rules.js";

const words = { oneSet: "1 set", setCount: (n) => `${n} sets` };
const set = (o = {}) => ({ reps: 10, weight: 45, duration_sec: null, distance_m: null, is_warmup: false, ...o });

// History ------------------------------------------------------------------------------------
test("H1.2 a day with a note but no sets is listed; a day with neither is not", () => {
  assert.equal(isListed({ sets: [], notes: "felt tired" }), true);
  assert.equal(isListed({ sets: [], notes: "  " }), false);
  assert.equal(isListed({ sets: [], notes: null }), false);
  assert.equal(isListed({ sets: [set()], notes: null }), true);
});

test("H1.3 a warm-up is listed but not counted in the day's set count", () => {
  const day = [set({ is_warmup: true }), set(), set(), set()];
  assert.match(daySummary(day, words), /^3 sets/);
  assert.equal(isListed({ sets: [set({ is_warmup: true })], notes: null }), true);
  assert.match(daySummary([set({ is_warmup: true })], words), /^0 sets/);
});

test("a day with one work set says 1 set, then volume", () => {
  assert.equal(daySummary([set({ reps: 10, weight: 45 })], words), "1 set · 450 kg");
});

// Progress -----------------------------------------------------------------------------------
const primary = { 1: "weight", 2: "weight", 3: "volume", 4: "duration", 5: "distance" };
const row = (exercise_id, entry_date, over) => ({ exercise_id, entry_date, top_weight: null, volume: null, max_duration_sec: null, total_distance_m: null, ...over });

test("P1.1 weight: the heaviest set of the day", () => {
  const s = buildSeries([row(1, "2026-12-01", { top_weight: 50 }), row(1, "2026-12-03", { top_weight: 55 })], (id) => primary[id]);
  assert.deepEqual(s[0].points, [{ date: "2026-12-01", value: 50 }, { date: "2026-12-03", value: 55 }]);
});

test("P1.2 volume adds up per day, and a weight of 0 adds 0", () => {
  const s = buildSeries([row(3, "2026-12-01", { volume: "450" }), row(3, "2026-12-02", { volume: 0 })], (id) => primary[id]);
  assert.deepEqual(s[0].points.map((p) => p.value), [450, 0]);
});

test("P1.3 duration: the longest set of the day", () => {
  const s = buildSeries([row(4, "2026-12-01", { max_duration_sec: 90 })], (id) => primary[id]);
  assert.equal(s[0].points[0].value, 90);
});

test("P1.4 distance: the total of the day", () => {
  const s = buildSeries([row(5, "2026-12-01", { total_distance_m: 5000 })], (id) => primary[id]);
  assert.equal(s[0].points[0].value, 5000);
});

test("P1.5 variants with the same chart metric merge per day (weight: heaviest, volume: sum)", () => {
  const w = buildSeries([row(1, "2026-12-01", { top_weight: 50 }), row(2, "2026-12-01", { top_weight: 60 })], (id) => primary[id]);
  assert.equal(w.length, 1);
  assert.deepEqual(w[0].ids.sort(), [1, 2]);
  assert.equal(w[0].points[0].value, 60);
  const v = buildSeries([row(3, "2026-12-01", { volume: 100 }), row(3, "2026-12-01", { volume: 50 })], (id) => primary[id]);
  assert.equal(v[0].points[0].value, 150);
});

test("P1.6 different chart metrics get their own series, never mixed", () => {
  const s = buildSeries([row(1, "2026-12-01", { top_weight: 50 }), row(5, "2026-12-01", { total_distance_m: 800 })], (id) => primary[id]);
  assert.deepEqual(s.map((x) => x.metric).sort(), ["distance", "weight"]);
});

test("P1.7 values 40, 45, 50 give latest 50, best 50, change +10; change is against the first value in range", () => {
  const pts = [40, 45, 50].map((value, i) => ({ date: `2026-12-0${i + 1}`, value }));
  assert.deepEqual(trend(pts), { latest: 50, best: 50, change: 10 });
  assert.deepEqual(trend([{ value: 50 }, { value: 60 }, { value: 55 }]), { latest: 55, best: 60, change: 5 });
});

test("P1.8 range buttons count back from today; All starts in 2000", () => {
  assert.equal(rangeFrom("2026-12-05", 30), "2026-11-05");
  assert.equal(rangeFrom("2026-12-05", 365), "2025-12-05");
  assert.equal(rangeFrom("2026-12-05", 0), "2000-01-01");
});

test("P1.10 no rows, or rows without a value, give no series", () => {
  assert.deepEqual(buildSeries([], (id) => primary[id]), []);
  assert.deepEqual(buildSeries([row(1, "2026-12-01", {})], (id) => primary[id]), []);
});

// Routines -----------------------------------------------------------------------------------
const items = [{ exercise_id: 1, sets: 3 }, { exercise_id: 2, sets: "5" }];

test("R1.1 a routine with exercises and set counts is accepted", () => {
  const r = checkRoutine({ nameEn: " Push ", nameZh: "", items });
  assert.deepEqual(r.values, { name_en: "Push", name_zh: null, items: [{ exercise_id: 1, sets: 3 }, { exercise_id: 2, sets: 5 }] });
});

test("R1.2 a set count that is empty, 0, 2.5 or abc is refused", () => {
  for (const sets of ["", "0", "2.5", "abc", "-1", "51"]) {
    assert.equal(checkRoutine({ nameEn: "A", items: [{ exercise_id: 1, sets }] }).error, "badSets", sets);
  }
  assert.equal(checkRoutine({ nameEn: "A", items: [{ exercise_id: 1, sets: "50" }] }).error, undefined);
});

test("R1.7 a routine needs a name in one language and at least one exercise", () => {
  assert.equal(checkRoutine({ nameEn: " ", nameZh: "", items }).error, "needName");
  assert.equal(checkRoutine({ nameEn: "", nameZh: "推", items }).error, undefined);
  assert.equal(checkRoutine({ nameEn: "A", items: [] }).error, "needItem");
});

test("R1.3 and L1.3 only the creator edits; everyone else views", () => {
  assert.equal(formMode({ created_by: "me" }, "me"), "edit");
  assert.equal(formMode({ created_by: "other" }, "me"), "view");
});

test("R1.4 archived routines are hidden unless asked for", () => {
  const rs = [{ name_en: "A" }, { name_en: "B", archived: true }];
  assert.deepEqual(filterRoutines(rs).map((r) => r.name_en), ["A"]);
  assert.deepEqual(filterRoutines(rs, { showArchived: true }).map((r) => r.name_en), ["A", "B"]);
});

test("R1.6 a routine is found by its English or Chinese name", () => {
  const rs = [{ name_en: "Push day", name_zh: "推日" }, { name_en: "Legs", name_zh: null }];
  assert.equal(filterRoutines(rs, { q: "PUSH" }).length, 1);
  assert.equal(filterRoutines(rs, { q: "推" }).length, 1);
  assert.equal(filterRoutines(rs, { q: "legs" })[0].name_en, "Legs");
});

// Library ------------------------------------------------------------------------------------
const ex = (id, over = {}) => ({ id, name_en: `E${id}`, name_zh: null, parent_id: null, archived: false, category: "chest", ...over });

test("L1.1 an exercise needs a required metric (and a name)", () => {
  assert.equal(checkExercise({ nameEn: "A", required: [], primary: "reps" }), "needMetric");
  assert.equal(checkExercise({ nameEn: "", nameZh: "", required: ["reps"], primary: "reps" }), "needName");
  assert.equal(checkExercise({ nameEn: "A", required: ["reps"], optional: ["weight"], primary: "weight" }), null);
});

test("L1.10 the chart metric must be one of the picked metrics", () => {
  assert.equal(checkExercise({ nameEn: "A", required: ["reps"], optional: [], primary: "weight" }), "badPrimary");
});

test("L1.2 a name already used by another exercise is found, ignoring case; its own name is not a clash", () => {
  const cat = [ex(1, { name_en: "Bench Press" }), ex(2, { name_en: "Squat", name_zh: "深蹲", archived: true })];
  assert.equal(findNameClash(cat, null, "bench press", "").id, 1);
  assert.equal(findNameClash(cat, null, "", "深蹲").archived, true);
  assert.equal(findNameClash(cat, 1, "Bench Press", ""), null);
  assert.equal(findNameClash(cat, null, "Row", ""), null);
});

test("L1.4 archived exercises are hidden unless asked for", () => {
  const cat = [ex(1), ex(2, { archived: true })];
  assert.deepEqual(filterCatalog(cat).map((e) => e.id), [1]);
  assert.deepEqual(filterCatalog(cat, { showArchived: true }).map((e) => e.id), [1, 2]);
});

test("L1.9 the library filters by category and search together", () => {
  const cat = [ex(1, { name_en: "Bench", category: "chest" }), ex(2, { name_en: "Bench row", category: "back" }), ex(3, { name_en: "Squat", category: "legs" })];
  assert.deepEqual(filterCatalog(cat, { cat: "back", q: "bench" }).map((e) => e.id), [2]);
  assert.deepEqual(filterCatalog(cat, { q: "bench" }).map((e) => e.id), [1, 2]);
});

test("L1.6 a variant is never offered as a parent (one level only); neither is itself", () => {
  const cat = [ex(1), ex(2, { parent_id: 1 }), ex(3), ex(4, { archived: true })];
  assert.deepEqual(parentChoices(cat, 3, null).map((e) => e.id), [1]);
  assert.deepEqual(parentChoices(cat, 3, 4).map((e) => e.id), [1, 4]);
});

test("L1.7 an exercise that has variants cannot become a variant", () => {
  const cat = [ex(1), ex(2, { parent_id: 1 })];
  assert.equal(canBeVariant(cat, 1), false);
  assert.equal(canBeVariant(cat, 2), true);
});

test("L1.8 deleting a parent turns its variants into normal exercises", () => {
  const cat = [ex(1), ex(2, { parent_id: 1 }), ex(3)];
  const after = withoutExercise(cat, 1);
  assert.deepEqual(after.map((e) => e.id), [2, 3]);
  assert.equal(after[0].parent_id, null);
});

test("L1.5 an exercise used in any routine, archived ones too, cannot be deleted", () => {
  const rs = [{ archived: true, items: [{ exercise_id: 7, sets: 3 }] }, { archived: false, items: [{ exercise_id: 8, sets: 3 }] }];
  assert.equal(routinesUsing(rs, 7).length, 1);
  assert.equal(routinesUsing(rs, 9).length, 0);
});

test("P1.9 weights show in lb when the unit is lb", () => {
  units.weight = "lb";
  assert.equal(daySummary([set({ reps: 10, weight: 45 })], words), "1 set · 992.08 lb");
  units.weight = "kg";
});
