// The trends view: averages, a daily chart, hit rate, a calendar strip and the weight line for 7, 30 or 90 days.
// Gets the store through ctx; must not import the store or any other view.
import { displayWeight } from "./units.js?v=2";
import { lastDays, qualifyingDays, averagePercent, hitRate, dailyPercent, calendarStrip, weightTrend, weightChange } from "./stats.js?v=2";
import { barChart, lineChart } from "./charts.js?v=1";
import { el } from "./fields.js?v=2";
import { addDays } from "../../shared/dates.js";

const PERIODS = [7, 30, 90];
const KEYS = ["kcal", "protein", "fat", "carbs"];
const BAND = [0.9, 1.1]; // "on target": 90 to 110% of goal
const MAX = 90; // days loaded in one go; the period buttons only choose how many to show
const CHART_MAX = 1.5; // the daily bars stop at 150%

export function mount(root, ctx) {
  const { store, t, prefs, today } = ctx;
  let period = 30, macro = "kcal", loaded = false, req = 0;
  let entriesByDate = new Map(), incomplete = new Set(), goals = [], weights = [];

  // A row of exclusive buttons; the chosen one is aria-pressed.
  const group = (items, get, set) => {
    const nav = el("nav", { className: "view-toggle" });
    const buttons = items.map(([value, text]) => {
      const b = el("button", { type: "button", textContent: text });
      b.addEventListener("click", () => { set(value); sync(); draw(); });
      return [value, b];
    });
    const sync = () => buttons.forEach(([v, b]) => b.setAttribute("aria-pressed", String(v === get())));
    nav.append(...buttons.map(([, b]) => b));
    sync();
    return nav;
  };
  const section = (title, ...kids) => el("section", { className: "trend-section" }, el("h3", { textContent: title }), ...kids);
  const box = () => el("div", {});

  const avgBox = box(), dailyChart = box(), hitBox = box(), calBox = box(), weightBox = box(), weightChart = box();
  const readError = el("p", { className: "error", role: "alert" });
  root.replaceChildren(
    group(PERIODS.map((n) => [n, t("daysShort", { n })]), () => period, (v) => { period = v; }),
    readError,
    section(t("avgTitle"), avgBox),
    section(t("dailyTitle"), group(KEYS.map((k) => [k, t(k === "kcal" ? "calories" : k)]), () => macro, (v) => { macro = v; }),
      dailyChart, el("p", { className: "empty", textContent: t("chartNote") })),
    section(t("hitTitle", { lo: Math.round(BAND[0] * 100), hi: Math.round(BAND[1] * 100) }), hitBox),
    section(t("calTitle"), calBox),
    section(t("weightTitle"), weightChart, weightBox));

  const row = (label, text, key, ratio) => {
    const r = el("div", { className: `sum-row${key ? ` m-${key}` : ""}` },
      el("div", { className: "sum-text" }, el("span", { textContent: label }), el("span", { textContent: text })));
    if (ratio != null) {
      const fill = el("div", { className: "fill" });
      fill.style.width = `${Math.min(ratio, 1) * 100}%`; // capped; the exact percent is the text
      r.append(el("div", { className: "track" }, fill));
    }
    return r;
  };
  const label = (k) => t(k === "kcal" ? "calories" : k);

  function draw() {
    const now = today();
    const system = prefs.getSystem();
    const dates = lastDays(now, period);
    const days = qualifyingDays({ dates, entriesByDate, incomplete });
    const input = { days, entriesByDate, goals };

    // Averages over the days that qualify
    const avg = averagePercent(input);
    avgBox.replaceChildren(
      ...(avg.percent ? KEYS.map((k) => {
        const r = avg.percent[k];
        return row(label(k), r === null ? "—" : `${Math.round(r * 100)}%`, k, r);
      }) : []),
      el("p", { className: "empty", textContent: avg.percent ? t("basedOn", { n: avg.days }) : t("noQualifying") }));

    // Daily percent for the chosen macro: every day shown, not only qualifying ones
    const bars = dailyPercent({ dates, entriesByDate, goals }).map((d) => ({ label: d.date, value: d.percent?.[macro] ?? null }));
    barChart(dailyChart, bars, { color: `var(--macro-${macro})`, max: CHART_MAX, guide: 1 });

    // Hit rate within the band
    const hits = hitRate({ ...input, band: BAND });
    hitBox.replaceChildren(...KEYS.map((k) => row(label(k), hits[k].total ? t("hitCount", hits[k]) : "—")));

    // Calendar strip
    const cells = calendarStrip({ dates, entriesByDate, incomplete }).map((c) =>
      el("span", { className: `cal cal-${c.state}`, title: c.date }));
    const legend = ["logged", "incomplete", "empty"].map((s) =>
      el("span", { className: "legend" }, el("span", { className: `cal cal-${s}` }), t(`cal_${s}`)));
    calBox.replaceChildren(el("div", { className: "cal-grid" }, ...cells), el("div", { className: "legend-row" }, ...legend));

    // Weight line and the changes
    const trend = weightTrend(weights);
    const unit = t(system === "us" ? "unit_lb" : "unit_kg");
    lineChart(weightChart, trend.filter((p) => p.entry_date >= addDays(now, -period))
      .map((p) => ({ date: p.entry_date, value: displayWeight(p.trend_kg, system) })), { color: "var(--accent)" });
    weightBox.replaceChildren(...PERIODS.map((n) => {
      const c = weightChange(trend, now, n);
      const d = c === null ? null : displayWeight(c, system);
      return row(t("lastDays", { n }), d === null ? "—" : `${d > 0 ? "+" : ""}${d} ${unit}`);
    }));
  }

  // One load covers every period: the last 90 days before today, grouped by date for stats.js.
  async function refresh() {
    const now = today();
    const from = addDays(now, -MAX), to = addDays(now, -1);
    const mine = ++req;
    try {
      const [rows, inc, g, w] = await Promise.all([
        store.entriesBetween(from, to), store.incompleteDays(from, to), store.goals(), store.weights("1970-01-01", "9999-12-31")]);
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
