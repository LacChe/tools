// DOM helpers shared by the nutrition views: element builder, labelled field, the entry/food form with its
// validation, a guarded write, a two-tap delete and a bottom sheet. No data logic, no store.
import { UNITS, formatAmount, parseAmount } from "./units.js?v=2";
import { parseNum } from "../../shared/numbers.js";

const MAX = 100000; // a macro or quantity must be below this

export const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
export const field = (label, input) => el("label", { className: "field" }, el("span", { textContent: label }), input);

// name, protein, fat, carbs, quantity and unit. read() applies the same rules as the database.
// fold puts the macros first and hides name and quantity until asked for.
export function entryFields(t, { nameRequired = false, fold = false } = {}) {
  const num = () => el("input", { type: "text", inputMode: "decimal", autocomplete: "off" });
  const name = el("input", { type: "text", maxLength: 100, autocomplete: "off" });
  const macro = { protein: num(), fat: num(), carbs: num() };
  const qty = num();
  const unit = el("select", {}, el("option", { value: "", textContent: "—" }),
    ...Object.keys(UNITS).map((u) => el("option", { value: u, textContent: t(`unit_${u}`) })));
  const nameField = field(t(nameRequired ? "name" : "entryName"), name);
  const macroRow = el("div", { className: "field-row" }, ...Object.entries(macro).map(([k, i]) => field(t(k), i)));
  const qtyRow = el("div", { className: "field-row" }, field(t("quantity"), qty), field(t("unit"), unit));
  const more = fold ? el("details", {}, el("summary", { textContent: t("nameQty") }), nameField, qtyRow) : null;
  const nodes = more ? [macroRow, more] : [nameField, macroRow, qtyRow];

  const read = () => {
    if (nameRequired && !name.value.trim()) return { error: t("badName") };
    const m = {};
    for (const [k, input] of Object.entries(macro)) {
      const n = parseNum(input.value); // empty counts as 0
      if (Number.isNaN(n) || n < 0 || n >= MAX) return { error: t("badMacros") };
      m[k] = n ?? 0;
    }
    if (!(m.protein > 0 || m.fat > 0 || m.carbs > 0)) return { error: t("badMacros") };
    const q = parseAmount(qty.value);
    if (Number.isNaN(q) || (q !== null && (q <= 0 || q >= MAX)) || (q === null) !== (unit.value === "")) return { error: t("badQty") };
    return { fields: { name: name.value.trim() || null, qty_value: q, qty_unit: q === null ? null : unit.value, ...m } };
  };
  const set = (row) => {
    name.value = row?.name ?? "";
    for (const [k, input] of Object.entries(macro)) input.value = row ? String(row[k]) : "";
    qty.value = row?.qty_value == null ? "" : formatAmount(row.qty_value, row.qty_unit);
    unit.value = row?.qty_unit ?? "";
    if (more) more.open = false;
  };
  const unfold = () => { if (more) more.open = true; };
  return { nodes, read, set, unfold };
}

// Runs a write with the button disabled, so a double tap cannot add twice.
export async function guard(t, button, errorEl, job) {
  errorEl.textContent = "";
  button.disabled = true;
  try { await job(); } catch (e) { errorEl.textContent = t("saveFail", { msg: e.message }); } finally { button.disabled = false; }
}

// Two taps to delete: the first arms the button for four seconds. reset() disarms it.
export function deleteButton(t, onConfirm) {
  const button = el("button", { type: "button", className: "danger-btn" });
  let timer = null;
  const reset = () => { clearTimeout(timer); delete button.dataset.armed; button.textContent = t("delete"); };
  button.addEventListener("click", () => {
    if (!button.dataset.armed) {
      button.dataset.armed = "1";
      button.textContent = t("deleteArm");
      timer = setTimeout(reset, 4000);
      return;
    }
    reset();
    onConfirm();
  });
  reset();
  return { button, reset };
}

// A panel rising from the bottom, appended to body. onClose runs on every close, however it was triggered.
export function sheet(t, title, kids, onClose) {
  const closeBtn = el("button", { type: "button", className: "panel-close", textContent: "×", ariaLabel: t("close") });
  const heading = el("h2", { className: "panel-title", textContent: title });
  const overlay = el("div", { className: "overlay sheet-overlay" }, el("div", { className: "panel sheet", role: "dialog", ariaModal: "true" },
    el("div", { className: "panel-header" }, heading, closeBtn), ...kids));
  const close = () => {
    if (!overlay.classList.contains("open")) return;
    overlay.classList.remove("open");
    document.activeElement?.blur(); // puts the phone keyboard away
    onClose?.();
  };
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  // A phone keyboard covers the page without resizing it, so the overlay follows the part still visible.
  const view = window.visualViewport;
  const fit = () => Object.assign(overlay.style, { top: `${view.offsetTop}px`, height: `${view.height}px`, bottom: "auto" });
  view?.addEventListener("resize", fit);
  view?.addEventListener("scroll", fit);
  document.body.append(overlay);
  return { open: () => overlay.classList.add("open"), close, setTitle: (text) => { heading.textContent = text; } };
}
