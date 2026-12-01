// Expense rules and figures. Plain functions: values in, values out. No page or database code.
import { localISO } from "../../shared/dates.js";
import { monthBack } from "./common.js";

// { value } rounded to 2 decimals, or { error } holding the string key to show.
// Zero is refused when adding; an edit may set 0 (the row is then removed).
export const parseAmount = (raw, { allowZero = false } = {}) => {
  const v = Number(raw);
  if (raw.trim() === "" || !Number.isFinite(v)) return { error: "badAmount" };
  if (Math.abs(v) >= 1e12) return { error: "bigAmount" };
  const value = Math.round(v * 100) / 100;
  if (value === 0 && !allowZero) return { error: "zeroAmount" };
  return { value };
};

// Entries may not be dated after today. Dates are "YYYY-MM-DD".
export const isFutureDate = (date, today) => date > today;

// A row that adds up to zero is not kept.
export const isZero = (amount) => Math.abs(Number(amount)) < 0.005;

// The saved currency if it is still offered, else the first one.
export const pickCurrency = (saved, currencies) =>
  saved && currencies.some((c) => c.code === saved) ? saved : currencies[0]?.code;

// [{ date, rows }], newest day first, rows in category order.
export const groupByDay = (entries, catOrder) => {
  const days = new Map();
  for (const e of entries) {
    if (isZero(e.amount)) continue;
    if (!days.has(e.entry_date)) days.set(e.entry_date, []);
    days.get(e.entry_date).push(e);
  }
  return [...days.keys()].sort().reverse().map((date) => ({
    date,
    rows: days.get(date).sort((a, b) => (catOrder.get(a.category) ?? 0) - (catOrder.get(b.category) ?? 0)),
  }));
};

// One item per currency in a day: the net, and each category with a non-zero net for the ratio bar.
export const daySums = (rows) => {
  const byCur = new Map();
  for (const e of rows) {
    if (!byCur.has(e.currency)) byCur.set(e.currency, new Map());
    const perCat = byCur.get(e.currency);
    perCat.set(e.category, (perCat.get(e.category) ?? 0) + Number(e.amount));
  }
  return [...byCur].map(([currency, perCat]) => {
    const net = [...perCat.values()].reduce((a, v) => a + v, 0);
    const segs = [...perCat].filter(([, v]) => Math.abs(v) >= 0.005);
    const absSum = segs.reduce((a, [, v]) => a + Math.abs(v), 0);
    return { currency, net, segs, absSum };
  });
};

// The report's starting date range for a given "now".
export const defaultRange = (now) => ({ from: localISO(monthBack(now)), to: localISO(now) });

// Per-type figures for a report. Every type with a net gets a slice, sized by its amount ignoring sign;
// slices with a negative net are drawn shaded. The total (net) includes negatives.
export const reportTotals = (rows) => {
  const nets = new Map();
  for (const r of rows) nets.set(r.category, (nets.get(r.category) ?? 0) + Number(r.amount));
  const list = [...nets].filter(([, v]) => Math.abs(v) >= 0.005);
  const pos = list.filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const neg = list.filter(([, v]) => v < 0).sort((a, b) => a[1] - b[1]);
  const slices = [...pos, ...neg];
  const absSum = slices.reduce((a, [, v]) => a + Math.abs(v), 0);
  const net = list.reduce((a, [, v]) => a + v, 0);
  return { nets, list, pos, neg, slices, absSum, net };
};
