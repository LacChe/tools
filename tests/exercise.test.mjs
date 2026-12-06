// Run from the repo root: node --test
// Expected results come from the confirmed examples (IDs) in the user stories doc, not from the code.
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import * as common from "../tools/exercise/common.js";
import { clampToToday, summarize, setText, copySource, parseSet, workSets } from "../tools/exercise/logic.js";
import { twoTap } from "../shared/two-tap.js";
import { convert } from "../tools/nutrition/units.js";

const { units, toDisplayWeight, fromDisplayWeight, toDisplayDistance, fromDisplayDistance, fmtWeight, fmtDistance, fmtDuration, parseDuration } = common;
const words = { side: (s) => (s === "left" ? "Left" : "Right"), warmup: "warm-up" };
const reset = () => { units.weight = "kg"; units.distance = "m"; };

// A device with its own storage and its own copy of common.js, as a phone and a laptop would be.
const device = async (name, stored) => {
  globalThis.localStorage = { getItem: () => stored ?? null, setItem(_, v) { this.saved = v; } };
  const mod = await import(`../tools/exercise/common.js?device=${name}`);
  const storage = globalThis.localStorage;
  delete globalThis.localStorage;
  return { mod, storage };
};

// X1 units ----------------------------------------------------------------------------------------
test("X1.1 a new device starts with kg and m", () => {
  assert.deepEqual({ ...units }, { weight: "kg", distance: "m" });
});

test("X1.2 weight unit lb: 45 kg shows as 99.21 lb", () => {
  units.weight = "lb";
  assert.equal(toDisplayWeight(45), 99.21);
  assert.equal(fmtWeight(45), "99.21 lb");
  reset();
});

test("X1.3 weight unit lb: 100 lb is stored as 45.359 kg", () => {
  units.weight = "lb";
  assert.equal(fromDisplayWeight(100), 45.359);
  reset();
});

test("X1.4 distance unit km: 1500 m shows as 1.5 km", () => {
  units.distance = "km";
  assert.equal(toDisplayDistance(1500), 1.5);
  assert.equal(fmtDistance(1500), "1.5 km");
  reset();
});

test("X1.5 distance unit km: 2 km is stored as 2000 m", () => {
  units.distance = "km";
  assert.equal(fromDisplayDistance(2), 2000);
  reset();
});

test("X1.6 changing back to kg shows kg again, and the stored value never changed", () => {
  units.weight = "lb";
  const stored = fromDisplayWeight(100);
  units.weight = "kg";
  assert.equal(fmtWeight(stored), "45.4 kg");
  assert.equal(fmtWeight(45), "45 kg");
});

test("X1.7 each device keeps its own unit choice", async () => {
  const phone = await device("phone", JSON.stringify({ weight: "lb", distance: "km" }));
  const laptop = await device("laptop", null);
  assert.deepEqual({ ...phone.mod.units }, { weight: "lb", distance: "km" });
  assert.deepEqual({ ...laptop.mod.units }, { weight: "kg", distance: "m" });
  // A choice saved on the laptop goes to the laptop's storage only.
  globalThis.localStorage = laptop.storage;
  laptop.mod.units.weight = "lb";
  laptop.mod.saveUnits();
  delete globalThis.localStorage;
  assert.equal(JSON.parse(laptop.storage.saved).weight, "lb");
  assert.equal(phone.storage.saved, undefined);
});

test("X1.8 the exercise app and the nutrition app show the same weight in lb", () => {
  units.weight = "lb";
  for (const kg of [45, 70, 82.5, 100]) {
    assert.equal(toDisplayWeight(kg), Number(convert(kg, "kg", "lb").toFixed(2)), `${kg} kg`);
  }
  reset();
});

// X2 logging a set -------------------------------------------------------------------------------
const set = (over = {}) => ({ reps: 10, weight: 45, duration_sec: null, distance_m: null, side: null, is_warmup: false, ...over });

test("X2.3 three identical sets show as 3 × 10 @ 45 kg", () => {
  assert.equal(summarize([set(), set(), set()], words), "3 × 10 @ 45 kg");
});

test("X2.4 different sets are listed one after another", () => {
  assert.equal(summarize([set(), set({ reps: 8, weight: 50 })], words), "10 @ 45 kg, 8 @ 50 kg");
});

test("X2.5 a warm-up set is tagged", () => {
  assert.match(setText(set({ is_warmup: true }), words), /warm-up/);
  assert.doesNotMatch(setText(set(), words), /warm-up/);
});

const field = (metric, raw, extra = {}) => ({ metric, raw, shown: true, required: false, ...extra });

test("X2.6 a required value left empty is refused and named", () => {
  assert.deepEqual(parseSet([field("reps", "", { required: true }), field("weight", "45")]), { error: "needValue", metric: "reps" });
  assert.deepEqual(parseSet([field("reps", "10", { required: true }), field("weight", "", { required: true })]), { error: "needValue", metric: "weight" });
});

test("X2.7 a value that is not a number is refused and named", () => {
  assert.deepEqual(parseSet([field("reps", "ten", { required: true })]), { error: "badNumber", metric: "reps" });
  assert.deepEqual(parseSet([field("reps", "10", { required: true }), field("weight", "heavy")]), { error: "badNumber", metric: "weight" });
  assert.deepEqual(parseSet([field("reps", "2.5", { required: true })]), { error: "badNumber", metric: "reps" });
});

test("X2.8 a duration of 90 is 90 seconds, shown as 1:30", () => {
  assert.equal(parseDuration("90"), 90);
  assert.equal(fmtDuration(90), "1:30");
  assert.equal(parseSet([field("duration", "90", { required: true })]).values.duration_sec, 90);
});

test("X2.9 a duration of 1:30 is 90 seconds", () => {
  assert.equal(parseDuration("1:30"), 90);
  assert.equal(parseSet([field("duration", "1:30", { required: true })]).values.duration_sec, 90);
});

test("X2.10 a duration of 1:75 or abc is refused", () => {
  assert.equal(parseDuration("1:75"), null);
  assert.equal(parseDuration("abc"), null);
  assert.deepEqual(parseSet([field("duration", "1:75", { required: true })]), { error: "badNumber", metric: "duration" });
});

test("X2.13 an exercise done one side at a time stores the side; others never do", () => {
  const f = [field("reps", "10", { required: true })];
  assert.equal(parseSet(f, { unilateral: true, side: "left" }).values.side, "left");
  assert.equal(parseSet(f, { unilateral: true, side: "" }).values.side, null);
  assert.equal(parseSet(f, { unilateral: false, side: "left" }).values.side, null);
});

test("a weight of 0 is accepted, but reps must be given", () => {
  const ok = parseSet([field("reps", "8", { required: true }), field("weight", "0")]);
  assert.equal(ok.values.weight, 0);
  assert.equal(ok.values.reps, 8);
  assert.equal(parseSet([field("reps", "", { required: true }), field("weight", "0")]).error, "needValue");
});

test("0 reps, 0 duration and 0 distance are refused: something must be done", () => {
  assert.deepEqual(parseSet([field("reps", "0", { required: true })]), { error: "needValue", metric: "reps" });
  assert.equal(parseSet([field("reps", "5", { required: true }), field("distance", "0")]).error, "needValue");
  assert.equal(parseSet([field("duration", "0", { required: true })]).error, "needValue");
});

test("a hidden optional field is ignored, and a hidden required one is refused", () => {
  assert.equal(parseSet([field("reps", "10", { required: true }), field("distance", "500", { shown: false })]).values.distance_m, null);
  assert.equal(parseSet([field("reps", "10", { required: true, shown: false })]).error, "needValue");
});

test("the form is read in the display units: 100 lb is stored as kg", () => {
  units.weight = "lb";
  const r = parseSet([field("reps", "5", { required: true }), field("weight", "100")]);
  assert.equal(r.values.weight, 45.359);
  reset();
});

test("a warm-up flag is kept", () => {
  assert.equal(parseSet([field("reps", "10", { required: true })], { warmup: true }).values.is_warmup, true);
  assert.equal(parseSet([field("reps", "10", { required: true })]).values.is_warmup, false);
});

// X3 fixing a set ---------------------------------------------------------------------------------
test("X3.1 copy last set uses the exercise's last set today", () => {
  const today = [set({ exercise_id: 1, reps: 10 }), set({ exercise_id: 2, reps: 99 }), set({ exercise_id: 1, reps: 8 })];
  assert.equal(copySource(today, 1, [set({ reps: 5 })]).reps, 8);
});

test("X3.2 with no set today, copy last set uses the previous session", () => {
  const earlier = [set({ reps: 12 }), set({ reps: 9 })];
  assert.equal(copySource([set({ exercise_id: 2 })], 1, earlier).reps, 9);
  assert.equal(copySource([], 1, []), null);
});

test("X3.4 to X3.6 delete needs a second tap within 4 seconds", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const log = [];
    const del = twoTap({ onArm: () => log.push("armed"), onDisarm: () => log.push("disarmed") });
    // X3.4: one tap arms and does not confirm.
    assert.equal(del.tap(), false);
    assert.equal(del.isArmed(), true);
    // X3.5: a second tap inside the window confirms.
    mock.timers.tick(3900);
    assert.equal(del.tap(), true);
    assert.equal(del.isArmed(), false);
    // X3.6: after 4 seconds it disarms and the next tap only arms again.
    assert.equal(del.tap(), false);
    mock.timers.tick(4000);
    assert.equal(del.isArmed(), false);
    assert.equal(del.tap(), false);
    assert.deepEqual(log, ["armed", "disarmed", "armed", "disarmed", "armed"]);
  } finally {
    mock.timers.reset();
  }
});

// Answers to the open questions -------------------------------------------------------------------
test("a day in the future is not allowed: it becomes today", () => {
  assert.equal(clampToToday("2026-12-06", "2026-12-05"), "2026-12-05");
  assert.equal(clampToToday("2099-01-01", "2026-12-05"), "2026-12-05");
  assert.equal(clampToToday("2026-12-05", "2026-12-05"), "2026-12-05");
  assert.equal(clampToToday("2026-11-30", "2026-12-05"), "2026-11-30");
});

test("warm-up sets are only in the log, not in a day's set count", () => {
  const day = [set({ is_warmup: true }), set(), set(), set()];
  assert.equal(workSets(day).length, 3);
});
