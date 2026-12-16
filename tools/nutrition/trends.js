// The trends view: percent-of-goal lines and the weight graph over one chosen range, and a month calendar.
// Gets the store through ctx; must not import the store or any other view.
import { displayWeight } from "./units.js?v=3";
import { lastDays, dailyPercent, weightTrend } from "./stats.js?v=7";
import { percentChart, weightChart } from "./charts.js?v=3";
import { drawCalendar } from "./calendar.js?v=8";
import { getLang } from "./i18n.js?v=10";
import { el } from "../../shared/dom.js";
import { addDays, parseISO, daysBetween } from "../../shared/dates.js";

const SCALES = [["W", 7], ["M", 30], ["3M", 90], ["All", null]]; // null: back to the first record
const KEYS = ["kcal", "protein", "fat", "carbs"];
const EPOCH = "1970-01-01";

export function mount(root, ctx) {
  const { store, t, prefs, today } = ctx;
  let days = 30, month = today().slice(0, 7), loaded = false, req = 0;
  let entriesByDate = new Map(), incomplete = new Set(), goals = [], weights = [];
  const hidden = new Set(); // macro lines switched off

  const button = (text, onClick, className = "") => {
    const b = el("button", { type: "button", textContent: text, className });
    b.addEventListener("click", onClick);
    return b;
  };

  const scales = SCALES.map(([name, n]) => [n, button(t(`scale${name}`), () => { days = n; draw(); })]);
  const lines = KEYS.map((k) => [k, button(t(k === "kcal" ? "kcal" : k), () => {
    if (!hidden.delete(k)) hidden.add(k);
    draw();
  }, `line-btn m-${k}`)]);

  const pctBox = el("div"), weightTitle = el("p", { className: "chart-title" }), weightBox = el("div"), calBox = el("div");
  const readError = el("p", { className: "error", role: "alert" });
  root.replaceChildren(
    el("nav", { className: "view-toggle" }, ...scales.map(([, b]) => b)),
    readError,
    el("section", { className: "trend-section" }, el("p", { className: "chart-title", textContent: t("pctTitle") }),
      pctBox, el("div", { className: "line-row" }, ...lines.map(([, b]) => b))),
    el("section", { className: "trend-section" }, weightTitle, weightBox),
    calBox);

  // First, middle and last date, with years only when the range crosses one.
  const dateLabels = (dates) => {
    if (!dates.length) return [];
    const year = dates[0].slice(0, 4) !== dates.at(-1).slice(0, 4) ? "2-digit" : undefined;
    const format = (d) => parseISO(d).toLocaleDateString(getLang() === "zh" ? "zh-CN" : "en-GB", { day: "numeric", month: "short", year });
    return [...new Set([dates[0], dates[Math.floor((dates.length - 1) / 2)], dates.at(-1)])].map(format);
  };

  // The days before today that the range covers; today's food is not finished, so it is never one of them.
  const pastDates = (now) => {
    const first = [...entriesByDate.keys(), ...weights.map((w) => w.entry_date)].sort()[0] ?? now;
    return lastDays(now, days ?? Math.max(0, daysBetween(first, now)));
  };

  function drawPercent(dates) {
    const percents = dailyPercent({ dates, entriesByDate, goals, incomplete });
    if (!percents.some((d) => d.percent)) {
      pctBox.replaceChildren(el("p", { className: "empty", textContent: t("noPercent") }));
      return;
    }
    percentChart(pctBox, {
      count: dates.length,
      labels: dateLabels(dates),
      series: KEYS.filter((k) => !hidden.has(k)).reverse().map((k) => ( // reversed: calories is drawn on top
        { values: percents.map((d) => d.percent?.[k] ?? null), color: `var(--macro-${k})`, width: k === "kcal" ? "--nutrition-kcal-line-width" : "--nutrition-line-width" })),
    });
  }

  // Unlike the percent graph this one includes today, and partial days still count.
  function drawWeight(now) {
    const system = prefs.getSystem();
    weightTitle.textContent = t("weightGraph", { unit: t(system === "us" ? "unit_lb" : "unit_kg") });
    const trend = weightTrend(weights).filter((p) => p.entry_date <= now); // smoothed over all history, then cut
    const from = days === null ? trend[0]?.entry_date ?? now : addDays(now, 1 - days);
    const dates = [...lastDays(now, daysBetween(from, now)), now];
    const points = trend.filter((p) => p.entry_date >= from).map((p) => ({
      x: daysBetween(from, p.entry_date), value: displayWeight(p.weight_kg, system), trend: displayWeight(p.trend_kg, system) }));
    if (!points.length) { weightBox.replaceChildren(el("p", { className: "empty", textContent: t("noWeights") })); return; }
    weightChart(weightBox, { count: dates.length, points, labels: dateLabels(dates) });
  }

  function draw() {
    const now = today();
    for (const [n, b] of scales) b.setAttribute("aria-pressed", String(n === days));
    for (const [k, b] of lines) b.setAttribute("aria-pressed", String(!hidden.has(k)));
    drawPercent(pastDates(now));
    drawWeight(now);
    drawCalendar(calBox, {
      month, entriesByDate, incomplete, today: now,
      onPick: ctx.openDay,
      onMonth: (m) => { month = m; draw(); },
    });
  }

  // Loads everything once; the scale and the month only choose what to show.
  async function refresh() {
    const now = today();
    const mine = ++req;
    try {
      const [rows, inc, g, w] = await Promise.all([
        store.entriesBetween(EPOCH, now), store.incompleteDays(EPOCH, now), store.goals(), store.weights(EPOCH, now)]);
      if (mine !== req) return;
      entriesByDate = new Map();
      for (const r of rows) entriesByDate.set(r.entry_date, [...(entriesByDate.get(r.entry_date) ?? []), r]);
      incomplete = inc; goals = g; weights = w; loaded = true;
      readError.textContent = "";
      draw();
    } catch (e) {
      if (mine === req) readError.textContent = e.message;
    }
  }

  return { show() { if (!loaded) return refresh(); draw(); }, refresh };
}
