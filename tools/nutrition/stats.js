// Pure: statistics over rows the caller has already loaded. Never calls new Date() or Date.now(): dates are passed in.
// May import shared/dates.js and macros.js only. The weight functions are here; the day-based ones arrive with the trends view.
import { addDays } from "../../shared/dates.js";

const ALPHA = 0.1; // each new weight moves the trend a tenth of the way

// weights: [{ entry_date, weight_kg }] ascending. The first point seeds the trend; gaps between dates are ignored,
// so the trend moves per logged weight, not per calendar day.
export const weightTrend = (weights) => {
  let trend = null;
  return weights.map((w) => {
    trend = trend === null ? w.weight_kg : trend + ALPHA * (w.weight_kg - trend);
    return { entry_date: w.entry_date, weight_kg: w.weight_kg, trend_kg: trend };
  });
};

// The last point on or before a date, or null.
const lastOnOrBefore = (trend, date) => {
  let found = null;
  for (const p of trend) if (p.entry_date <= date) found = p;
  return found;
};

// trend_kg at endDate minus trend_kg at the last point on or before endDate minus `days`.
// Null when no point is that old (or there is none at endDate).
export const weightChange = (trend, endDate, days) => {
  const end = lastOnOrBefore(trend, endDate);
  const start = lastOnOrBefore(trend, addDays(endDate, -days));
  return end && start ? end.trend_kg - start.trend_kg : null;
};
