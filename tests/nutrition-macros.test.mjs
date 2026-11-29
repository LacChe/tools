// Run from the repo root: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { kcal, sumMacros, goalFor, percentOfGoal } from "../tools/nutrition/macros.js";

const goal = (effective_from, protein = 200, fat = 90, carbs = 260) => ({ effective_from, protein, fat, carbs });

test("200 / 90 / 260 g is 2,650 kcal", () => {
  assert.equal(kcal({ protein: 200, fat: 90, carbs: 260 }), 2650);
});

test("sumMacros adds each macro and derives kcal from the sums", () => {
  const s = sumMacros([{ protein: 10, fat: 5, carbs: 20 }, { protein: 2.5, fat: 0, carbs: 0 }]);
  assert.deepEqual(s, { protein: 12.5, fat: 5, carbs: 20, kcal: 12.5 * 4 + 45 + 80 });
});

test("sumMacros of no rows is all zero", () => {
  assert.deepEqual(sumMacros([]), { protein: 0, fat: 0, carbs: 0, kcal: 0 });
});

test("goalFor is null before the first goal", () => {
  assert.equal(goalFor([goal("2026-01-10")], "2026-01-09"), null);
  assert.equal(goalFor([], "2026-01-09"), null);
});

test("goalFor uses a goal on its effective date", () => {
  const g = goal("2026-01-10");
  assert.equal(goalFor([g], "2026-01-10"), g);
});

test("goalFor between two goals uses the earlier one", () => {
  const a = goal("2026-01-01");
  const b = goal("2026-03-01", 180);
  assert.equal(goalFor([a, b], "2026-02-28"), a);
  assert.equal(goalFor([a, b], "2026-03-01"), b);
  assert.equal(goalFor([a, b], "2026-12-31"), b);
});

test("percentOfGoal is null when there is no goal", () => {
  assert.equal(percentOfGoal({ protein: 100, fat: 45, carbs: 130 }, null), null);
});

test("percentOfGoal is each macro over its goal, and kcal over goal kcal", () => {
  const p = percentOfGoal({ protein: 100, fat: 45, carbs: 130 }, goal("2026-01-01"));
  assert.deepEqual(p, { protein: 0.5, fat: 0.5, carbs: 0.5, kcal: 0.5 });
});

test("going over the goal gives a ratio above 1, not a cap", () => {
  const p = percentOfGoal({ protein: 400, fat: 0, carbs: 0 }, goal("2026-01-01"));
  assert.equal(p.protein, 2);
});

test("a macro with a goal of 0 has a null percent and the others still count", () => {
  const p = percentOfGoal({ protein: 100, fat: 10, carbs: 130 }, goal("2026-01-01", 200, 0, 260));
  assert.equal(p.fat, null);
  assert.equal(p.protein, 0.5);
  assert.ok(p.kcal > 0);
});

test("kcal percent is null when every goal is 0", () => {
  const p = percentOfGoal({ protein: 1, fat: 1, carbs: 1 }, goal("2026-01-01", 0, 0, 0));
  assert.equal(p.kcal, null);
});

import { scaleFields, scalePreset } from "../tools/nutrition/macros.js";

const oats = { qty_value: 0.25, qty_unit: "cup", protein: 6.5, fat: 2.5, carbs: 27 };

test("scaleFields at 2x doubles the quantity and all three macros", () => {
  assert.deepEqual(scaleFields(oats, 2), { qty_value: 0.5, qty_unit: "cup", protein: 13, fat: 5, carbs: 54 });
});

test("scaleFields at 1x returns the same values", () => {
  assert.deepEqual(scaleFields(oats, 1), oats);
});

test("scaleFields leaves a missing quantity empty", () => {
  const r = scaleFields({ qty_value: null, qty_unit: null, protein: 10, fat: 0, carbs: 0 }, 3);
  assert.deepEqual(r, { qty_value: null, qty_unit: null, protein: 30, fat: 0, carbs: 0 });
});

test("scaleFields rounds macros to 2 decimals and the quantity to 3", () => {
  const r = scaleFields({ qty_value: 1, qty_unit: "g", protein: 1, fat: 1, carbs: 1 }, 1 / 3);
  assert.equal(r.protein, 0.33);
  assert.equal(r.qty_value, 0.333);
});

test("scalePreset scales by the amount over the saved quantity", () => {
  assert.deepEqual(scalePreset(oats, 0.5), { qty_value: 0.5, qty_unit: "cup", protein: 13, fat: 5, carbs: 54 });
  assert.deepEqual(scalePreset(oats, 0.25), oats);
});

test("scalePreset multiplies a food saved without a quantity", () => {
  const bar = { qty_value: null, qty_unit: null, protein: 10, fat: 4, carbs: 20 };
  assert.deepEqual(scalePreset(bar, 0.5), { qty_value: null, qty_unit: null, protein: 5, fat: 2, carbs: 10 });
});

test("scalePreset returns only entry fields", () => {
  assert.deepEqual(Object.keys(scalePreset({ ...oats, id: 1, name: "Oats", last_amount: 1 }, 1)), ["qty_value", "qty_unit", "protein", "fat", "carbs"]);
});
