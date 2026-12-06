// Expected results come from the confirmed examples (IDs) in the user stories doc, not from the code.
import { test } from "node:test";
import assert from "node:assert/strict";
import { checkEntry, checkAmount, shortcutAmounts, startAmount, percentText, barWidth, dayState, pickable, nextMonthDisabled, leadingBlanks } from "../tools/nutrition/rules.js";
import { sumMacros } from "../tools/nutrition/macros.js";

const food100g = { name: "Oats", qty_value: 100, qty_unit: "g", protein: 10, fat: 5, carbs: 60 };
const times = { name: "Egg", qty_value: null, qty_unit: null, protein: 6, fat: 5, carbs: 0 };

test("N1.1 kcal is exact in the sums; display rounds it", () => {
  assert.equal(sumMacros([{ protein: 200, fat: 90, carbs: 260 }]).kcal, 2650);
  assert.equal(Math.round(sumMacros([{ protein: 1.3, fat: 1, carbs: 1 }]).kcal), 18);
});

test("N1.7 the bar is full above 100%, and the text shows the real percent to 2 decimals", () => {
  assert.equal(barWidth(1.5), 100);
  assert.equal(barWidth(0.25), 25);
  assert.equal(percentText(1.5), "150%");
  assert.equal(percentText(1.23456), "123.46%");
  assert.equal(percentText(0.5), "50%");
});

test("N1.6 with no ratio there is no text and no bar", () => {
  assert.equal(percentText(null), "");
  assert.equal(barWidth(null), null);
});

test("N2.4 an amount of 0, negative, empty, abc, or 100000 or more is refused", () => {
  for (const text of ["0", "-1", "", "abc", "100000"]) assert.equal(checkAmount(food100g, text), null, text);
  assert.ok(checkAmount(food100g, "99999"));
});

test("N2.1 a saved 100 g food added as 200 g doubles quantity and macros", () => {
  const r = checkAmount(food100g, "200");
  assert.deepEqual([r.fields.qty_value, r.fields.protein, r.fields.fat, r.fields.carbs], [200, 20, 10, 120]);
});

test("N2.2 a food without a quantity added as 2 is twice the food", () => {
  const r = checkAmount(times, "2");
  assert.deepEqual([r.fields.protein, r.fields.fat, r.fields.qty_value], [12, 10, null]);
});

test("N2.5 a times value of 1000 or more is refused", () => {
  assert.equal(checkAmount(times, "1000"), null);
  assert.ok(checkAmount(times, "999"));
});

test("N2.4 an amount that makes a macro 100000 or more is refused", () => {
  assert.equal(checkAmount({ ...food100g, protein: 5000 }, "5000"), null);
});

test("N2.6 the amount starts at the last one used, else the saved quantity, else 1", () => {
  assert.equal(startAmount({ ...food100g, last_amount: 150 }), 150);
  assert.equal(startAmount(food100g), 100);
  assert.equal(startAmount(times), 1);
});

test("N2.7 shortcuts are half, one and two times the saved quantity", () => {
  assert.deepEqual(shortcutAmounts(food100g), [50, 100, 200]);
  assert.deepEqual(shortcutAmounts(times), [0.5, 1, 2]);
});

const entry = (o = {}) => ({ name: "", protein: "10", fat: "", carbs: "", qty: "", unit: "", ...o });

test("N2.8 an entry with all macros 0 or empty is refused", () => {
  assert.equal(checkEntry(entry({ protein: "" })).error, "badMacros");
  assert.equal(checkEntry(entry({ protein: "0", fat: "0", carbs: "0" })).error, "badMacros");
});

test("N2.9 a negative, non-numeric or 100000+ macro is refused", () => {
  for (const protein of ["-1", "abc", "100000"]) assert.equal(checkEntry(entry({ protein })).error, "badMacros", protein);
});

test("N2.10 a quantity without a unit, or a unit without a quantity, is refused", () => {
  assert.equal(checkEntry(entry({ qty: "100" })).error, "badQty");
  assert.equal(checkEntry(entry({ unit: "g" })).error, "badQty");
  assert.equal(checkEntry(entry({ qty: "0", unit: "g" })).error, "badQty");
  assert.equal(checkEntry(entry({ qty: "abc", unit: "g" })).error, "badQty");
  assert.deepEqual(checkEntry(entry({ qty: "1½", unit: "cup" })).fields.qty_value, 1.5);
});

test("N2.11 a saved food needs a name; an entry does not", () => {
  assert.equal(checkEntry(entry({ name: "  " }), { nameRequired: true }).error, "badName");
  assert.equal(checkEntry(entry({ name: "" })).fields.name, null);
  assert.equal(checkEntry(entry({ name: " Oats " }), { nameRequired: true }).fields.name, "Oats");
});

test("N2.12 an empty macro counts as 0", () => {
  const f = checkEntry(entry({ protein: "10", fat: "", carbs: "" })).fields;
  assert.deepEqual([f.protein, f.fat, f.carbs], [10, 0, 0]);
});

test("N2.13 a comma is a decimal point", () => {
  assert.equal(checkEntry(entry({ protein: "4,5" })).fields.protein, 4.5);
});

test("N6.1 weeks start on Monday; later days and the next month cannot be picked", () => {
  assert.equal(leadingBlanks("2024-01"), 0); // 1 Jan 2024 was a Monday
  assert.equal(leadingBlanks("2026-12"), 1); // 1 Dec 2026 is a Tuesday
  assert.equal(leadingBlanks("2026-11"), 6); // 1 Nov 2026 is a Sunday
  assert.equal(pickable("2026-12-06", "2026-12-06"), true);
  assert.equal(pickable("2026-12-07", "2026-12-06"), false);
  assert.equal(nextMonthDisabled("2026-12", "2026-12-06"), true);
  assert.equal(nextMonthDisabled("2026-11", "2026-12-06"), false);
});

test("N6.2 a day is logged, partial or empty; partial wins", () => {
  const entries = new Map([["2026-12-01", [{}]], ["2026-12-02", [{}]], ["2026-12-03", []]]);
  const partial = new Set(["2026-12-02"]);
  assert.equal(dayState("2026-12-01", entries, partial), "logged");
  assert.equal(dayState("2026-12-02", entries, partial), "partial");
  assert.equal(dayState("2026-12-03", entries, partial), "empty");
  assert.equal(dayState("2026-12-04", entries, partial), "empty");
});
