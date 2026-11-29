// Pure: statistics over rows the caller has already loaded. Never calls new Date() or Date.now(): dates are passed in.
// May import shared/dates.js and macros.js only.
// entriesByDate: Map<date, Entry[]>   incomplete: Set<date>   goals: Goal[]
// Percent values are ratios (1 = 100%). A date with no entries, or with no goal in force, has no percent.
import { addDays } from "../../shared/dates.js";
import { sumMacros, goalFor, percentOfGoal } from "./macros.js?v=2";

const KEYS = ["protein", "fat", "carbs", "kcal"];
const EPS = 1e-9; // a ratio such as 198/180 may land a hair off 1.1; the band is inclusive

// The n dates before today, oldest first.
export const lastDays = (today, n) => Array.from({ length: n }, (_, i) => addDays(today, i - n));

// Whole days from one date to a later one. Both parse as UTC midnight, so clock changes cannot skew it.
export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000);

// Each date's percent of that day's own goal. null (a gap) for a partial day, a day with no entries or no goal.
export const dailyPercent = ({ dates, entriesByDate, goals, incomplete }) =>
  dates.map((date) => {
    const rows = entriesByDate.get(date);
    const counted = rows?.length && !incomplete.has(date);
    return { date, percent: counted ? percentOfGoal(sumMacros(rows), goalFor(goals, date)) : null };
  });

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
