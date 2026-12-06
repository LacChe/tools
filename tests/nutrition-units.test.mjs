// Run from the repo root: node --test
import { test } from "node:test";
import assert from "node:assert/strict";
import { UNITS, kindOf, convert, formatQty, formatAmount, parseAmount, displayWeight, toKg } from "../tools/nutrition/units.js";
import { parseNum } from "../shared/numbers.js";

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} is not near ${b}`);
const t = (key) => ({ unit_cup: "cup", unit_fl_oz: "fl oz" })[key] ?? key;

test("mass converts both ways inside the kind", () => {
  near(convert(1, "kg", "g"), 1000);
  near(convert(1000, "g", "kg"), 1);
  near(convert(1, "lb", "oz"), 16, 1e-3);
  near(convert(16, "oz", "lb"), 1, 1e-3);
});

test("volume converts both ways inside the kind", () => {
  near(convert(1, "cup", "ml"), 240);
  near(convert(240, "ml", "cup"), 1);
  near(convert(1, "tbsp", "tsp"), 3, 1e-3);
  near(convert(1, "l", "fl_oz"), 1000 / 29.5735);
});

test("a value survives a round trip through another unit of its kind", () => {
  near(convert(convert(2.5, "cup", "tbsp"), "tbsp", "cup"), 2.5);
});

test("conversion across kinds is null", () => {
  assert.equal(convert(1, "cup", "g"), null);
  assert.equal(convert(1, "oz", "fl_oz"), null);
  assert.equal(convert(1, "piece", "ml"), null);
});

test("an unknown unit converts to null", () => {
  assert.equal(convert(1, "stone", "g"), null);
  assert.equal(convert(1, "g", "stone"), null);
});

test("every unit has a kind and a positive factor", () => {
  for (const [code, u] of Object.entries(UNITS)) {
    assert.ok(["mass", "volume", "count"].includes(u.kind), code);
    assert.ok(u.factor > 0, code);
  }
  assert.equal(kindOf("fl_oz"), "volume");
  assert.equal(kindOf("nope"), null);
});

test("formatQty shows the number and the translated unit", () => {
  assert.equal(formatQty(0.25, "cup", t), "¼ cup");
  assert.equal(formatQty(10, "fl_oz", t), "10 fl oz");
});

test("weight shows in the chosen system and is stored back as kg", () => {
  assert.equal(displayWeight(70, "metric"), 70);
  assert.equal(displayWeight(70, "us"), 154.32);
  assert.equal(toKg(154.32, "us"), 69.998);
  assert.equal(toKg(70, "metric"), 70);
});

test("parseNum still reads a comma as a decimal point", () => {
  assert.equal(parseNum("4,5"), 4.5);
  assert.equal(parseNum(""), null);
  assert.ok(Number.isNaN(parseNum("abc")));
});

const SHOWN = [[0.125, "⅛"], [0.25, "¼"], [0.333, "⅓"], [0.5, "½"], [0.667, "⅔"], [0.75, "¾"]];

test("each fraction shows for kitchen and count units, alone and mixed", () => {
  for (const unit of ["cup", "tbsp", "tsp", "piece", "serving"]) {
    for (const [value, text] of SHOWN) {
      assert.equal(formatAmount(value, unit), text);
      assert.equal(formatAmount(value + 1, unit), `1${text}`);
    }
  }
  assert.equal(formatAmount(12.5, "cup"), "12½");
});

test("a value not within 0.005 of a fraction stays decimal", () => {
  assert.equal(formatAmount(0.4, "cup"), "0.4");
  assert.equal(formatAmount(0.506, "cup"), "0.506");
  assert.equal(formatAmount(0.504, "cup"), "½");
  assert.equal(formatAmount(2, "cup"), "2");
});

test("mass and volume measures stay decimal", () => {
  for (const unit of ["g", "kg", "oz", "lb", "ml", "l", "fl_oz"]) assert.equal(formatAmount(1.5, unit), "1.5");
});

test("shown text reads back", () => {
  assert.equal(parseAmount("1½"), 1.5);
  for (const [value, text] of SHOWN) {
    assert.ok(Math.abs(parseAmount(text) - value) < 0.001, text);
    assert.equal(formatAmount(parseAmount(`2${text}`), "cup"), `2${text}`);
  }
});

test("parseAmount reads decimals, and tells empty from invalid", () => {
  assert.equal(parseAmount(" 0.4 "), 0.4);
  assert.equal(parseAmount("4,5"), 4.5);
  assert.equal(parseAmount(""), null);
  for (const bad of ["abc", "½½", "1.5½", "-½", "1/2"]) assert.ok(Number.isNaN(parseAmount(bad)), bad);
});
