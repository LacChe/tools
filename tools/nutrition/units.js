// Pure: the unit table, conversion within one kind of unit, and formatting. May import only shared/numbers.js.
// Conversion never crosses kinds (a cup is not grams); that would need a food density database.
import { parseNum, round } from "../../shared/numbers.js";

// factor converts to the kind's base: g for mass, ml for volume, 1 for counts.
export const UNITS = {
  g: { kind: "mass", factor: 1 },
  kg: { kind: "mass", factor: 1000 },
  oz: { kind: "mass", factor: 28.3495 },
  lb: { kind: "mass", factor: 453.592 },
  ml: { kind: "volume", factor: 1 },
  l: { kind: "volume", factor: 1000 },
  tsp: { kind: "volume", factor: 4.92892 },
  tbsp: { kind: "volume", factor: 14.7868 },
  cup: { kind: "volume", factor: 240 },
  fl_oz: { kind: "volume", factor: 29.5735 },
  piece: { kind: "count", factor: 1 },
  serving: { kind: "count", factor: 1 },
};

const LB_PER_KG = 2.20462; // same as the exercise app, so a weight reads the same in both

export const kindOf = (unit) => UNITS[unit]?.kind ?? null;

// Null when the kinds differ or a unit is unknown. The result is not rounded.
export const convert = (value, from, to) => {
  const a = UNITS[from];
  const b = UNITS[to];
  if (!a || !b || a.kind !== b.kind) return null;
  return (value * a.factor) / b.factor;
};

// Kitchen and count units read as fractions; weighed and metric amounts stay decimal.
const FRACTION_UNITS = ["cup", "tbsp", "tsp", "piece", "serving"];
const FRACTIONS = { "⅛": 1 / 8, "¼": 1 / 4, "⅓": 1 / 3, "½": 1 / 2, "⅔": 2 / 3, "¾": 3 / 4 };
const NEAR = 0.005; // how far a stored decimal may be from a fraction and still show as it

// Display only: storage stays decimal. 1.5 cup -> "1½", 0.4 cup -> "0.4", 1.5 g -> "1.5".
export const formatAmount = (value, unit) => {
  if (FRACTION_UNITS.includes(unit)) {
    const whole = Math.floor(value);
    const hit = Object.entries(FRACTIONS).find(([, f]) => Math.abs(value - whole - f) <= NEAR);
    if (hit) return `${whole || ""}${hit[0]}`;
  }
  return String(round(value, 3));
};

// Reads back what formatAmount shows, plus typed decimals. null if empty, NaN if invalid.
export const parseAmount = (text) => {
  const s = String(text).trim();
  const glyph = s.slice(-1);
  if (!Object.hasOwn(FRACTIONS, glyph)) return parseNum(s);
  const whole = s.slice(0, -1);
  if (!/^\d*$/.test(whole)) return NaN;
  return round(Number(whole) + FRACTIONS[glyph], 3); // 3 decimals, as the database column keeps
};

// "¼ cup": the label comes from t("unit_<code>").
export const formatQty = (value, unit, t) => `${formatAmount(value, unit)} ${t(`unit_${unit}`)}`;

// system is "metric" | "us".
export const displayWeight = (kg, system) => (system === "us" ? round(kg * LB_PER_KG, 2) : round(kg, 1)); // lb to 2 decimals, as in the exercise app
export const toKg = (value, system) => round(system === "us" ? value / LB_PER_KG : value, 3);
