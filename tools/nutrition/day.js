// The day view: date header, totals, weight and Partial day, the day's entries, and the docked add buttons.
// Gets the store through ctx; imports only its own parts, never the store or another view.
import { goalFor } from "./macros.js?v=3";
import { formatQty } from "./units.js?v=3";
import { el, guard } from "./fields.js?v=5";
import { drawSummary } from "./summary.js?v=3";
import { mountWeightRow } from "./weight-row.js?v=3";
import { createAmountSheet } from "./amount.js?v=3";
import { createFoods } from "./foods.js?v=2";
import { createEntrySheet } from "./entry.js?v=2";
import { getLang } from "./i18n.js?v=9";
import { round } from "../../shared/numbers.js";
import { addDays, parseISO } from "../../shared/dates.js";

const QUICK = 6; // quick-add buttons

export function mount(root, ctx) {
  const { store, cache, t, today } = ctx;
  let date = today();
  let seen = date; // the day this view last saw, so a page left open overnight moves on to the new today
  let entries = [], foods = [], goals = [], incomplete = false, loaded = false, req = 0;

  // Date navigation lives in the page header. The date input is invisible over the label, so a tap opens the picker.
  const prev = el("button", { type: "button", className: "nav-btn", textContent: "‹", ariaLabel: t("prevDay") });
  const next = el("button", { type: "button", className: "nav-btn", textContent: "›", ariaLabel: t("nextDay") });
  const dateText = el("span");
  const dateInput = el("input", { type: "date", required: true, ariaLabel: t("date") });
  ctx.dayNav.replaceChildren(prev, el("label", { className: "date-pick" }, dateText, dateInput), next);

  const summary = el("div", { className: "summary" });
  const weightBox = el("div", { className: "weight-box" });
  const partial = el("input", { type: "checkbox" });
  const readError = el("p", { className: "error", role: "alert" });
  const list = el("div", { className: "entries" });
  const quick = el("div", { className: "quick-grid" });
  const allBtn = el("button", { type: "button", className: "all-btn", textContent: t("allFoods") });
  const manualBtn = el("button", { type: "button", className: "primary", textContent: t("manual") });
  const dock = el("div", { className: "dock" }, el("p", { className: "caption", textContent: t("quickAdd") }), quick,
    el("div", { className: "add-row" }, allBtn, manualBtn));
  root.replaceChildren(summary,
    el("div", { className: "day-row" }, weightBox, el("label", { className: "check" }, partial, t("partialDay"))),
    readError, list, dock);

  const weightRow = mountWeightRow(weightBox, ctx);
  const parts = { getDate: () => date, onAdded: () => refresh(), onChanged: () => refresh() };
  const amount = createAmountSheet(ctx, parts);
  const allFoods = createFoods(ctx, { onPick: amount.open, onChanged: parts.onChanged });
  const entrySheet = createEntrySheet(ctx, parts);
  allBtn.addEventListener("click", () => allFoods.open());
  manualBtn.addEventListener("click", () => entrySheet.openNew());

  function drawDate() {
    const year = date.slice(0, 4) === today().slice(0, 4) ? undefined : "numeric";
    dateText.textContent = parseISO(date).toLocaleDateString(getLang() === "zh" ? "zh-CN" : "en-GB",
      { weekday: "short", day: "numeric", month: "short", year });
    dateInput.value = date;
  }

  function drawList() {
    if (!entries.length) { list.replaceChildren(el("p", { className: "empty", textContent: t("noEntries") })); return; }
    list.replaceChildren(el("p", { className: "caption list-head", textContent: t("macroColumns") }), ...entries.map((e) => {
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
    drawDate();
    partial.checked = incomplete;
    drawSummary(summary, { entries, goal: goalFor(goals, date) }, t);
    drawQuick();
    drawList();
  };

  async function refresh() {
    const now = today();
    if (date === seen) date = now;
    seen = now;
    drawDate();
    weightRow.show(date); // loads on its own and reports its own errors
    const mine = ++req; // a slower, older load must not overwrite a newer one
    partial.disabled = true; // until it shows this date's mark
    const day = date;
    const fetchDay = async () => {
      const [rows, g, inc, saved] = await Promise.all([
        store.entriesBetween(day, day), store.goals(), store.incompleteDays(day, day), store.presets()]);
      return { entries: rows, goals: g, incomplete: inc.has(day), foods: saved };
    };
    try {
      // A day seen before shows from the device first.
      await cache.cached(`nutrition.data.day.${day}`, fetchDay, (data) => {
        if (mine !== req) return;
        ({ entries, goals, incomplete, foods } = data);
        loaded = true;
        readError.textContent = "";
        partial.disabled = false;
        draw();
      });
    } catch (e) {
      if (mine === req) readError.textContent = e.message;
    }
  }
  const go = (d) => { date = d; return refresh(); };
  prev.addEventListener("click", () => go(addDays(date, -1)));
  next.addEventListener("click", () => go(addDays(date, 1)));
  dateInput.addEventListener("change", () => { if (dateInput.value) go(dateInput.value); });
  // Desktop browsers open the picker only from their own icon, which is invisible here.
  dateInput.addEventListener("click", () => { try { dateInput.showPicker?.(); } catch { /* the native tap still works */ } });

  partial.addEventListener("change", async () => {
    await guard(t, partial, readError, async () => {
      await store.setIncomplete(date, partial.checked);
      incomplete = partial.checked;
      ctx.changed();
      await refresh();
    });
    partial.checked = incomplete; // back to the saved state if the write failed
  });

  // open(d) shows a date chosen elsewhere; marking today as seen stops refresh() from moving it.
  const open = (d) => { seen = today(); return go(d); };
  return { show() { return loaded ? undefined : refresh(); }, refresh, open };
}
