// Pure rules for the entry form, the amount sheet, the day summary and the calendar. May import only units.js, macros.js and shared/numbers.js.
import { parseNum, round } from "../../shared/numbers.js";
import { parseAmount } from "./units.js?v=3";
import { scalePreset } from "./macros.js?v=3";

export const MAX = 100000; // a macro or quantity must be below this
export const MAX_TIMES = 1000; // for a food without a quantity, the amount is a multiplier

// Entry or saved food, from the text in the form. Errors: "badName", "badMacros", "badQty".
// An empty macro counts as 0, but at least one macro must be above 0. A quantity and a unit go together.
export const checkEntry = ({ name = "", protein = "", fat = "", carbs = "", qty = "", unit = "" }, { nameRequired = false } = {}) => {
  if (nameRequired && !name.trim()) return { error: "badName" };
  const m = {};
  for (const [k, text] of Object.entries({ protein, fat, carbs })) {
    const n = parseNum(text);
    if (Number.isNaN(n) || n < 0 || n >= MAX) return { error: "badMacros" };
    m[k] = n ?? 0;
  }
  if (!(m.protein > 0 || m.fat > 0 || m.carbs > 0)) return { error: "badMacros" };
  const q = parseAmount(qty);
  if (Number.isNaN(q) || (q !== null && (q <= 0 || q >= MAX)) || (q === null) !== (unit === "")) return { error: "badQty" };
  return { fields: { name: name.trim() || null, qty_value: q, qty_unit: q === null ? null : unit, ...m } };
};

// How much of a saved food to add. Null when it cannot be added; otherwise the amount and the entry it makes.
export const checkAmount = (preset, text) => {
  const amount = round(parseAmount(text) ?? 0, 3); // 3 decimals, as the database keeps
  if (!(amount > 0) || amount >= (preset.qty_value == null ? MAX_TIMES : MAX)) return null;
  const fields = scalePreset(preset, amount);
  const tooBig = [fields.protein, fields.fat, fields.carbs, fields.qty_value ?? 0].some((n) => n >= MAX);
  return tooBig ? null : { amount, fields };
};

// Half, one and two times the saved quantity (or 0.5, 1, 2 for a food without one).
export const shortcutAmounts = (preset, times = [0.5, 1, 2]) => times.map((x) => round((preset.qty_value ?? 1) * x, 3));

// What the amount starts at: the last one used, else the saved quantity, else 1.
export const startAmount = (preset) => preset.last_amount ?? preset.qty_value ?? 1;

// Summary: the text and the bar for a ratio (1 = on goal). No ratio, no text and no bar. The bar stops at full.
export const percentText = (ratio) => (ratio === null ? "" : `${round(ratio * 100, 2)}%`);
export const barWidth = (ratio) => (ratio === null ? null : Math.min(ratio, 1) * 100);

// Calendar: "YYYY-MM-DD" dates, month "YYYY-MM".
export const dayState = (date, entriesByDate, incomplete) => (incomplete.has(date) ? "partial" : entriesByDate.get(date)?.length ? "logged" : "empty");
export const pickable = (date, today) => date <= today;
export const nextMonthDisabled = (month, today) => month >= today.slice(0, 7);
// Weeks start on Monday: how many blank cells come before the 1st.
export const leadingBlanks = (month) => (new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1).getDay() + 6) % 7;
