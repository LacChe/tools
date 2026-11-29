// The weight view: log a weight, the daily list, the smoothed trend and its change over 7, 30 and 90 days.
// Gets the store through ctx; must not import the store or any other view.
import { displayWeight, toKg } from "./units.js?v=2";
import { daysBetween, weightTrend, weightChange } from "./stats.js?v=4";
import { weightChart } from "./charts.js?v=2";
import { el, field } from "./fields.js?v=3";
import { parseNum } from "../../shared/numbers.js";
import { addDays } from "../../shared/dates.js";

const PERIODS = [7, 30, 90];

export function mount(root, ctx) {
  const { store, t, prefs, today } = ctx;
  let weights = [], loaded = false, seen = today(), req = 0;
  const unit = () => t(prefs.getSystem() === "us" ? "unit_lb" : "unit_kg");

  const date = el("input", { type: "date", required: true, value: seen, ariaLabel: t("date") });
  const value = el("input", { type: "text", inputMode: "decimal", autocomplete: "off" });
  const note = el("input", { type: "text", maxLength: 200, autocomplete: "off" });
  const valueLabel = el("span");
  const saveBtn = el("button", { type: "submit", textContent: t("save") });
  const formError = el("p", { className: "error", role: "alert" });
  const form = el("form", { className: "stack", noValidate: true },
    field(t("date"), date), el("label", { className: "field" }, valueLabel, value),
    field(t("noteOptional"), note), saveBtn, formError);
  const summary = el("div", { className: "summary" });
  const chart = el("div", { className: "chart" });
  const list = el("div", { className: "entries" });
  const readError = el("p", { className: "error", role: "alert" });
  root.replaceChildren(form, summary, chart, readError, list);

  const shown = (kg, system) => `${displayWeight(kg, system)} ${unit()}`;

  function draw() {
    const system = prefs.getSystem();
    valueLabel.textContent = `${t("weight")} (${unit()})`;
    const trend = weightTrend(weights);
    const end = today();
    const row = (label, text) => el("div", { className: "sum-row" },
      el("div", { className: "sum-text" }, el("span", { textContent: label }), el("span", { textContent: text })));
    summary.replaceChildren(
      row(t("trend"), trend.length ? shown(trend[trend.length - 1].trend_kg, system) : "—"),
      ...PERIODS.map((n) => {
        const c = weightChange(trend, end, n);
        const d = c === null ? null : displayWeight(c, system);
        return row(t("lastDays", { n }), d === null ? "—" : `${d > 0 ? "+" : ""}${d} ${unit()}`);
      }));
    const from = addDays(end, -90);
    weightChart(chart, {
      count: 91,
      labels: [from, end],
      points: trend.filter((p) => p.entry_date >= from && p.entry_date <= end).map((p) => ({
        x: daysBetween(from, p.entry_date), value: displayWeight(p.weight_kg, system), trend: displayWeight(p.trend_kg, system) })),
    });

    if (!weights.length) { list.replaceChildren(el("p", { className: "empty", textContent: t("noWeights") })); return; }
    list.replaceChildren(...[...weights].reverse().map((w) => {
      const del = el("button", { type: "button", className: "danger-btn del-btn", textContent: t("delete") });
      del.addEventListener("click", () => {
        if (!del.dataset.armed) { // two taps to delete: the first arms the button for four seconds
          del.dataset.armed = "1";
          del.textContent = t("deleteArm");
          setTimeout(() => { delete del.dataset.armed; del.textContent = t("delete"); }, 4000);
          return;
        }
        write(del, () => store.deleteWeight(w.entry_date));
      });
      return el("div", { className: "weight-row" },
        el("span", { className: "entry-name", textContent: `${w.entry_date} · ${shown(w.weight_kg, system)}${w.note ? ` · ${w.note}` : ""}` }), del);
    }));
  }

  async function refresh() {
    const now = today();
    if (date.value === seen) date.value = now; // a page left open overnight moves on to the new today
    seen = now;
    const mine = ++req;
    try {
      const rows = await store.weights("1970-01-01", "9999-12-31");
      if (mine !== req) return;
      weights = rows; loaded = true;
      readError.textContent = "";
      draw();
    } catch (e) {
      if (mine === req) readError.textContent = e.message;
    }
  }

  // Runs a write with the button disabled, so a double tap cannot add twice.
  async function write(button, job) {
    formError.textContent = "";
    button.disabled = true;
    try { await job(); ctx.changed(); await refresh(); } catch (e) { formError.textContent = t("saveFail", { msg: e.message }); } finally { button.disabled = false; }
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const system = prefs.getSystem();
    const v = parseNum(value.value);
    if (!date.value || v === null || Number.isNaN(v) || v <= 0 || toKg(v, system) >= 1000) { formError.textContent = t("badWeight"); return; }
    write(saveBtn, async () => { await store.setWeight(date.value, toKg(v, system), note.value.trim()); value.value = ""; note.value = ""; });
  });

  return { show() { if (!loaded) return refresh(); draw(); }, refresh };
}
