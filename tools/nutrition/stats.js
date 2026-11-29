// Pure: statistics over rows the caller has already loaded. Never calls new Date() or Date.now(): dates are passed in.
// May import shared/dates.js and macros.js only.
// entriesByDate: Map<date, Entry[]>   incomplete: Set<date>   goals: Goal[]
// Percent values are ratios (1 = 100%). A date with no entries, or with no goal in force, has no percent.
import { addDays } from "../../shared/dates.js";
import { sumMacros, goalFor, percentOfGoal } from "./macros.js?v=2";

const KEYS = ["protein", "fat", "carbs", "kcal"];
const EPS = 1e-9; // a ratio such as 198/180 may land a hair off 1.1; the band is inclusive

// The n dates before today, oldest first, today excluded: today is never part of an average.
export const lastDays = (today, n) => Array.from({ length: n }, (_, i) => addDays(today, i - n));

// Days with at least one entry that are not marked incomplete.
export const qualifyingDays = ({ dates, entriesByDate, incomplete }) =>
  dates.filter((d) => entriesByDate.get(d)?.length && !incomplete.has(d));

// One day's percent of that day's own goal, or null (no entries, or no goal in force).
const dayPercent = (date, entriesByDate, goals) => {
  const rows = entriesByDate.get(date);
  return rows?.length ? percentOfGoal(sumMacros(rows), goalFor(goals, date)) : null;
};

// Mean of each counted day's percent, so a goal change never distorts older days. Days with no goal are skipped,
// and a macro whose goal is 0 on a day is skipped for that macro only. percent is null when no day counts.
export const averagePercent = ({ days, entriesByDate, goals }) => {
  const sum = { protein: 0, fat: 0, carbs: 0, kcal: 0 };
  const n = { protein: 0, fat: 0, carbs: 0, kcal: 0 };
  let counted = 0;
  for (const d of days) {
    const p = dayPercent(d, entriesByDate, goals);
    if (!p) continue;
    counted++;
    for (const k of KEYS) if (p[k] !== null) { sum[k] += p[k]; n[k]++; }
  }
  if (!counted) return { days: 0, percent: null };
  return { days: counted, percent: Object.fromEntries(KEYS.map((k) => [k, n[k] ? sum[k] / n[k] : null])) };
};

// hit = days with a percent inside the band (inclusive); total = days with a percent.
export const hitRate = ({ days, entriesByDate, goals, band = [0.9, 1.1] }) => {
  const out = Object.fromEntries(KEYS.map((k) => [k, { hit: 0, total: 0 }]));
  for (const d of days) {
    const p = dayPercent(d, entriesByDate, goals);
    if (!p) continue;
    for (const k of KEYS) {
      if (p[k] === null) continue;
      out[k].total++;
      if (p[k] >= band[0] - EPS && p[k] <= band[1] + EPS) out[k].hit++;
    }
  }
  return out;
};

// null percent draws a gap.
export const dailyPercent = ({ dates, entriesByDate, goals }) =>
  dates.map((date) => ({ date, percent: dayPercent(date, entriesByDate, goals) }));

// A day marked incomplete shows as incomplete even with no entries, because the person chose that.
export const calendarStrip = ({ dates, entriesByDate, incomplete }) =>
  dates.map((date) => ({ date, state: incomplete.has(date) ? "incomplete" : entriesByDate.get(date)?.length ? "logged" : "empty" }));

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
