// The day view: percent-of-goal bars, the day's entries, add and edit, the incomplete toggle.
// Gets the store through ctx; must not import the store or any other view.
import { sumMacros, goalFor, percentOfGoal, scaleFields } from "./macros.js?v=2";
import { formatQty } from "./units.js?v=2";
import { el, field, entryFields, modal } from "./fields.js?v=2";
import { parseNum, round } from "../../shared/numbers.js";
import { addDays } from "../../shared/dates.js";

const KEYS = ["kcal", "protein", "fat", "carbs"];
const LONG = 8; // a preset list longer than this gets a search box

export function mount(root, ctx) {
  const { store, t, today } = ctx;
  let date = today();
  let seen = date; // the day this view last saw, so a page left open overnight moves on to the new today
  let entries = [], presets = [], goals = [], incomplete = false, loaded = false, editing = null, req = 0, armTimer = null;

  // Day navigation
  const prev = el("button", { type: "button", className: "nav-btn", textContent: "‹", ariaLabel: t("prevDay") });
  const next = el("button", { type: "button", className: "nav-btn", textContent: "›", ariaLabel: t("nextDay") });
  const dateInput = el("input", { type: "date", required: true, ariaLabel: t("date") });
  const nav = el("div", { className: "day-nav" }, prev, dateInput, next);

  const summary = el("div", { className: "summary" });
  const toggle = el("button", { type: "button", className: "toggle-btn" });
  const readError = el("p", { className: "error", role: "alert" });

  // Add form
  const add = entryFields(t);
  const addBtn = el("button", { type: "submit", textContent: t("add") });
  const addError = el("p", { className: "error", role: "alert" });
  const addForm = el("form", { className: "stack", noValidate: true },
    el("h3", { textContent: t("addEntry") }), ...add.nodes, addBtn, addError);
  const list = el("div", { className: "entries" });

  // Edit overlay
  const edit = entryFields(t);
  const saveBtn = el("button", { type: "submit", textContent: t("save") });
  const delBtn = el("button", { type: "button", className: "danger-btn", textContent: t("delete") });
  const editError = el("p", { className: "error", role: "alert" });
  const editForm = el("form", { className: "stack", noValidate: true }, ...edit.nodes, saveBtn, delBtn, editError);
  const resetDelete = () => { clearTimeout(armTimer); delete delBtn.dataset.armed; delBtn.textContent = t("delete"); };
  const editModal = modal(t, t("editEntry"), [editForm], () => { resetDelete(); editing = null; });

  // Preset picker: tap a preset to add it to the shown day, scaled by the multiplier.
  const factor = el("input", { type: "text", inputMode: "decimal", autocomplete: "off", value: "1" });
  const search = el("input", { type: "search", className: "search", ariaLabel: t("searchPresets"), placeholder: t("searchPresets") });
  const pickList = el("div", {});
  const pickError = el("p", { className: "error", role: "alert" });
  const pickBtn = el("button", { type: "button", className: "toggle-btn", textContent: t("fromPreset") });
  const pickModal = modal(t, t("fromPreset"), [el("div", { className: "stack" }, field(t("multiplier"), factor), search, pickList, pickError)]);

  root.replaceChildren(nav, summary, toggle, readError, pickBtn, addForm, list);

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
      row.addEventListener("click", () => {
        editing = e; edit.set(e); editError.textContent = ""; editModal.open();
      });
      return row;
    }));
  }

  const draw = () => {
    dateInput.value = date;
    toggle.textContent = t(incomplete ? "dayIncomplete" : "markIncomplete");
    toggle.setAttribute("aria-pressed", String(incomplete));
    drawSummary();
    drawList();
  };

  async function refresh() {
    const now = today();
    if (date === seen) date = now;
    seen = now;
    dateInput.value = date;
    const mine = ++req; // a slower, older load must not overwrite a newer one
    try {
      const [rows, g, inc] = await Promise.all([store.entriesBetween(date, date), store.goals(), store.incompleteDays(date, date)]);
      if (mine !== req) return;
      entries = rows; goals = g; incomplete = inc.has(date); loaded = true;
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

  // Runs a write with the button disabled, so a double tap cannot add twice.
  async function write(button, errorEl, job) {
    errorEl.textContent = "";
    button.disabled = true;
    try { await job(); ctx.changed(); await refresh(); } catch (e) { errorEl.textContent = t("saveFail", { msg: e.message }); } finally { button.disabled = false; }
  }

  addForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const r = add.read();
    if (r.error) { addError.textContent = r.error; return; }
    write(addBtn, addError, async () => { await store.addEntry({ entry_date: date, ...r.fields }); add.set(null); });
  });

  editForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const r = edit.read();
    if (r.error) { editError.textContent = r.error; return; }
    write(saveBtn, editError, async () => { await store.updateEntry(editing.id, r.fields); editModal.close(); });
  });

  // Two taps to delete: the first arms the button for four seconds.
  delBtn.addEventListener("click", () => {
    if (!delBtn.dataset.armed) {
      delBtn.dataset.armed = "1";
      delBtn.textContent = t("deleteArm");
      armTimer = setTimeout(resetDelete, 4000);
      return;
    }
    const id = editing.id;
    resetDelete();
    write(delBtn, editError, async () => { await store.deleteEntry(id); editModal.close(); });
  });

  toggle.addEventListener("click", () => {
    write(toggle, readError, async () => { await store.setIncomplete(date, !incomplete); });
  });

  function drawPicker() {
    const q = search.value.trim().toLowerCase();
    search.hidden = presets.length <= LONG;
    const shown = presets.filter((p) => p.name.toLowerCase().includes(q));
    if (!shown.length) { pickList.replaceChildren(el("p", { className: "empty", textContent: t(presets.length ? "noMatch" : "noPresets") })); return; }
    pickList.replaceChildren(...shown.map((p) => {
      const qty = p.qty_value == null ? "" : ` · ${formatQty(p.qty_value, p.qty_unit, t)}`;
      const row = el("button", { type: "button", className: "entry-row" },
        el("span", { className: "entry-name", textContent: p.name + qty }),
        el("span", { className: "entry-macros", textContent: `${round(p.protein, 1)} / ${round(p.fat, 1)} / ${round(p.carbs, 1)}` }));
      row.addEventListener("click", () => {
        const f = parseNum(factor.value) ?? 1; // empty means 1
        if (Number.isNaN(f) || f <= 0 || f >= 1000) { pickError.textContent = t("badFactor"); return; }
        write(row, pickError, async () => {
          await store.addEntry({ entry_date: date, name: p.name, ...scaleFields(p, f) });
          await store.touchPreset(p.id);
          pickModal.close();
        });
      });
      return row;
    }));
  }
  search.addEventListener("input", drawPicker);
  pickBtn.addEventListener("click", async () => {
    pickError.textContent = ""; factor.value = "1"; search.value = "";
    try { presets = await store.presets(); } catch (e) { readError.textContent = e.message; return; }
    drawPicker();
    pickModal.open();
  });

  // open(d) shows a date chosen elsewhere; marking today as seen stops refresh() from moving it.
  const open = (d) => { seen = today(); return go(d); };
  return { show() { return loaded ? undefined : refresh(); }, refresh, open };
}
