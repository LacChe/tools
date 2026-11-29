// The day view: percent-of-goal bars, the day's entries, add and edit, the incomplete toggle.
// Gets the store through ctx; must not import the store or any other view.
import { sumMacros, goalFor, percentOfGoal } from "./macros.js?v=1";
import { UNITS, formatQty } from "./units.js?v=1";
import { parseNum, round } from "../../shared/numbers.js";
import { addDays } from "../../shared/dates.js";

const MAX = 100000; // a macro or quantity must be below this
const KEYS = ["kcal", "protein", "fat", "carbs"];
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const field = (label, input) => el("label", { className: "field" }, el("span", { textContent: label }), input);

// The fields an entry has, shared by the add form and the edit overlay. read() applies the same rules as the database.
function entryFields(t) {
  const num = () => el("input", { type: "text", inputMode: "decimal", autocomplete: "off" });
  const name = el("input", { type: "text", maxLength: 100, autocomplete: "off" });
  const macro = { protein: num(), fat: num(), carbs: num() };
  const qty = num();
  const unit = el("select", {}, el("option", { value: "", textContent: "—" }),
    ...Object.keys(UNITS).map((u) => el("option", { value: u, textContent: t(`unit_${u}`) })));
  const nodes = [
    field(t("entryName"), name),
    el("div", { className: "field-row" }, ...Object.entries(macro).map(([k, i]) => field(t(k), i))),
    el("div", { className: "field-row" }, field(t("quantity"), qty), field(t("unit"), unit)),
  ];

  const read = () => {
    const m = {};
    for (const [k, input] of Object.entries(macro)) {
      const n = parseNum(input.value); // empty counts as 0
      if (Number.isNaN(n) || n < 0 || n >= MAX) return { error: t("badMacros") };
      m[k] = n ?? 0;
    }
    if (!(m.protein > 0 || m.fat > 0 || m.carbs > 0)) return { error: t("badMacros") };
    const q = parseNum(qty.value);
    if (Number.isNaN(q) || (q !== null && (q <= 0 || q >= MAX)) || (q === null) !== (unit.value === "")) return { error: t("badQty") };
    return { fields: { name: name.value.trim() || null, qty_value: q, qty_unit: q === null ? null : unit.value, ...m } };
  };
  const set = (row) => {
    name.value = row?.name ?? "";
    for (const [k, input] of Object.entries(macro)) input.value = row ? String(row[k]) : "";
    qty.value = row?.qty_value == null ? "" : String(row.qty_value);
    unit.value = row?.qty_unit ?? "";
  };
  return { nodes, read, set };
}

export function mount(root, ctx) {
  const { store, t, today } = ctx;
  let date = today();
  let seen = date; // the day this view last saw, so a page left open overnight moves on to the new today
  let entries = [], goals = [], incomplete = false, loaded = false, editing = null, req = 0, armTimer = null;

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
  root.replaceChildren(nav, summary, toggle, readError, addForm, list);

  // Edit overlay, outside the page so it sits over everything
  const edit = entryFields(t);
  const saveBtn = el("button", { type: "submit", textContent: t("save") });
  const delBtn = el("button", { type: "button", className: "danger-btn", textContent: t("delete") });
  const editError = el("p", { className: "error", role: "alert" });
  const closeBtn = el("button", { type: "button", className: "panel-close", textContent: "×", ariaLabel: t("close") });
  const editForm = el("form", { className: "stack", noValidate: true }, ...edit.nodes, saveBtn, delBtn, editError);
  const overlay = el("div", { className: "overlay" }, el("div", { className: "panel", role: "dialog", ariaModal: "true" },
    el("div", { className: "panel-header" }, el("h2", { className: "panel-title", textContent: t("editEntry") }), closeBtn), editForm));
  document.body.append(overlay);

  const resetDelete = () => { clearTimeout(armTimer); delete delBtn.dataset.armed; delBtn.textContent = t("delete"); };
  const closeEdit = () => { overlay.classList.remove("open"); resetDelete(); editing = null; };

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
        editing = e; edit.set(e); editError.textContent = ""; overlay.classList.add("open");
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
    write(saveBtn, editError, async () => { await store.updateEntry(editing.id, r.fields); closeEdit(); });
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
    write(delBtn, editError, async () => { await store.deleteEntry(id); closeEdit(); });
  });

  toggle.addEventListener("click", () => {
    write(toggle, readError, async () => { await store.setIncomplete(date, !incomplete); });
  });

  closeBtn.addEventListener("click", closeEdit);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) closeEdit(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeEdit(); });

  return { show() { return loaded ? undefined : refresh(); }, refresh };
}
