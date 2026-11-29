// The day view: percent-of-goal bars, quick add, the day's entries and the incomplete toggle.
// Gets the store through ctx; imports only its own parts (the sheets), never the store or another view.
import { sumMacros, goalFor, percentOfGoal } from "./macros.js?v=3";
import { formatQty } from "./units.js?v=2";
import { el, guard } from "./fields.js?v=3";
import { createAmountSheet } from "./amount.js?v=1";
import { createFoods } from "./foods.js?v=1";
import { createEntrySheet } from "./entry.js?v=1";
import { round } from "../../shared/numbers.js";
import { addDays } from "../../shared/dates.js";

const KEYS = ["kcal", "protein", "fat", "carbs"];
const QUICK = 6; // quick-add buttons

export function mount(root, ctx) {
  const { store, t, today } = ctx;
  let date = today();
  let seen = date; // the day this view last saw, so a page left open overnight moves on to the new today
  let entries = [], foods = [], goals = [], incomplete = false, loaded = false, req = 0;

  // Day navigation
  const prev = el("button", { type: "button", className: "nav-btn", textContent: "‹", ariaLabel: t("prevDay") });
  const next = el("button", { type: "button", className: "nav-btn", textContent: "›", ariaLabel: t("nextDay") });
  const dateInput = el("input", { type: "date", required: true, ariaLabel: t("date") });
  const nav = el("div", { className: "day-nav" }, prev, dateInput, next);

  const summary = el("div", { className: "summary" });
  const toggle = el("button", { type: "button", className: "toggle-btn" });
  const readError = el("p", { className: "error", role: "alert" });

  const quick = el("div", { className: "quick-grid" });
  const allBtn = el("button", { type: "button", className: "all-btn", textContent: t("allFoods") });
  const manualBtn = el("button", { type: "button", className: "primary", textContent: t("manual") });
  const adding = el("div", { className: "adding" }, quick, el("div", { className: "add-row" }, allBtn, manualBtn));
  const list = el("div", { className: "entries" });

  const parts = { getDate: () => date, onAdded: () => refresh(), onChanged: () => refresh() };
  const amount = createAmountSheet(ctx, parts);
  const allFoods = createFoods(ctx, { onPick: amount.open, onChanged: parts.onChanged });
  const entrySheet = createEntrySheet(ctx, parts);
  allBtn.addEventListener("click", () => allFoods.open());
  manualBtn.addEventListener("click", () => entrySheet.openNew());

  root.replaceChildren(nav, summary, toggle, readError, adding, list);

  function drawSummary() {
    const totals = sumMacros(entries);
    const goal = goalFor(goals, date);
    const pct = percentOfGoal(totals, goal);
    const rows = KEYS.map((k) => {
      const amount = k === "kcal" ? `${Math.round(totals.kcal)} ${t("kcal")}` : `${round(totals[k], 1)} ${t("unit_g")}`;
      const r = pct?.[k] ?? null; // null: no goal, or a goal of 0 for this macro
      const row = el("div", { className: `sum-row m-${k}` },
        el("div", { className: "sum-text" }, el("span", { textContent: t(k === "kcal" ? "calories" : k) }),
          el("span", { textContent: r === null ? amount : `${amount} · ${Math.round(r * 100)}%` })));
      if (r !== null) {
        const fill = el("div", { className: "fill" });
        fill.style.width = `${Math.min(r, 1) * 100}%`; // capped; the exact percent is the text
        row.append(el("div", { className: "track" }, fill));
      }
      return row;
    });
    summary.replaceChildren(...rows, ...(goal ? [] : [el("p", { className: "empty", textContent: t("setGoalPrompt") })]));
  }

  function drawList() {
    if (!entries.length) { list.replaceChildren(el("p", { className: "empty", textContent: t("noEntries") })); return; }
    list.replaceChildren(...entries.map((e) => {
      const label = e.name || t("unnamed");
      const qty = e.qty_value == null ? "" : ` · ${formatQty(e.qty_value, e.qty_unit, t)}`;
      const row = el("button", { type: "button", className: "entry-row" },
        el("span", { className: "entry-name", textContent: label + qty }),
        el("span", { className: "entry-macros", textContent: `${round(e.protein, 1)} / ${round(e.fat, 1)} / ${round(e.carbs, 1)}` }));
      row.addEventListener("click", () => entrySheet.openEdit(e));
      return row;
    }));
  }

  // The most recently used saved foods; one never used is only in All foods.
  function drawQuick() {
    quick.replaceChildren(...foods.filter((p) => p.last_used_at).slice(0, QUICK).map((p) => {
      const b = el("button", { type: "button", className: "quick-btn" }, el("span", { textContent: `+ ${p.name}` }));
      b.addEventListener("click", () => amount.open(p));
      return b;
    }));
  }

  const draw = () => {
    dateInput.value = date;
    toggle.textContent = t(incomplete ? "dayIncomplete" : "markIncomplete");
    toggle.setAttribute("aria-pressed", String(incomplete));
    drawSummary();
    drawQuick();
    drawList();
  };

  async function refresh() {
    const now = today();
    if (date === seen) date = now;
    seen = now;
    dateInput.value = date;
    const mine = ++req; // a slower, older load must not overwrite a newer one
    try {
      const [rows, g, inc, saved] = await Promise.all([
        store.entriesBetween(date, date), store.goals(), store.incompleteDays(date, date), store.presets()]);
      if (mine !== req) return;
      entries = rows; foods = saved; goals = g; incomplete = inc.has(date); loaded = true;
      readError.textContent = "";
      draw();
    } catch (e) {
      if (mine === req) readError.textContent = e.message;
    }
  }
  const go = (d) => { date = d; return refresh(); };
  prev.addEventListener("click", () => go(addDays(date, -1)));
  next.addEventListener("click", () => go(addDays(date, 1)));
  dateInput.addEventListener("change", () => { if (dateInput.value) go(dateInput.value); });

  toggle.addEventListener("click", () => guard(t, toggle, readError, async () => {
    await store.setIncomplete(date, !incomplete);
    ctx.changed();
    await refresh();
  }));

  // open(d) shows a date chosen elsewhere; marking today as seen stops refresh() from moving it.
  const open = (d) => { seen = today(); return go(d); };
  return { show() { return loaded ? undefined : refresh(); }, refresh, open };
}
