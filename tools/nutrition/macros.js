// Pure: calories, totals, goal lookup and percent of goal. Imports nothing.
// Percentages are ratios (1 = 100%) computed at display time; none is ever stored.

export const kcal = ({ protein, fat, carbs }) => protein * 4 + fat * 9 + carbs * 4;

export const sumMacros = (rows) => {
  const sum = { protein: 0, fat: 0, carbs: 0 };
  for (const r of rows) { sum.protein += r.protein; sum.fat += r.fat; sum.carbs += r.carbs; }
  return { ...sum, kcal: kcal(sum) };
};

// goals are sorted ascending by effective_from; dates are "YYYY-MM-DD", so strings compare correctly.
export const goalFor = (goals, date) => {
  let found = null;
  for (const g of goals) if (g.effective_from <= date) found = g;
  return found;
};

const ratio = (actual, goal) => (goal > 0 ? actual / goal : null);

// Null when there is no goal; a key is null when its own goal is 0.
export const percentOfGoal = (totals, goal) => {
  if (!goal) return null;
  return {
    protein: ratio(totals.protein, goal.protein),
    fat: ratio(totals.fat, goal.fat),
    carbs: ratio(totals.carbs, goal.carbs),
    kcal: ratio(kcal(totals), kcal(goal)),
  };
};

// Quantity and all three macros scaled together. Macros are rounded to 2 decimals and the quantity to 3,
// the scale of the database columns, so a 2x add stores exactly what the column would keep anyway.
const fixed = (n, d) => Number(n.toFixed(d));
export const scaleFields = (row, factor) => ({
  qty_value: row.qty_value == null ? null : fixed(row.qty_value * factor, 3),
  qty_unit: row.qty_unit ?? null,
  protein: fixed(row.protein * factor, 2),
  fat: fixed(row.fat * factor, 2),
  carbs: fixed(row.carbs * factor, 2),
});

// A saved food at a chosen amount, in the food's own unit; for a food without a quantity the amount is a multiplier.
export const scalePreset = (preset, amount) => scaleFields(preset, preset.qty_value == null ? amount : amount / preset.qty_value);
