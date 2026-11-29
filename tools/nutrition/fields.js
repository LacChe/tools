// DOM helpers shared by the views that edit entries and presets: element builder, labelled field,
// the entry/preset form with its validation, and a modal. No data logic, no store; imports only units and numbers.
import { UNITS, formatAmount, parseAmount } from "./units.js?v=2";
import { parseNum } from "../../shared/numbers.js";

const MAX = 100000; // a macro or quantity must be below this

export const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
export const field = (label, input) => el("label", { className: "field" }, el("span", { textContent: label }), input);

// name, protein, fat, carbs, quantity and unit. read() applies the same rules as the database.
export function entryFields(t, { nameRequired = false } = {}) {
  const num = () => el("input", { type: "text", inputMode: "decimal", autocomplete: "off" });
  const name = el("input", { type: "text", maxLength: 100, autocomplete: "off" });
  const macro = { protein: num(), fat: num(), carbs: num() };
  const qty = num();
  const unit = el("select", {}, el("option", { value: "", textContent: "—" }),
    ...Object.keys(UNITS).map((u) => el("option", { value: u, textContent: t(`unit_${u}`) })));
  const nodes = [
    field(t(nameRequired ? "name" : "entryName"), name),
    el("div", { className: "field-row" }, ...Object.entries(macro).map(([k, i]) => field(t(k), i))),
    el("div", { className: "field-row" }, field(t("quantity"), qty), field(t("unit"), unit)),
  ];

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
  };
  return { nodes, read, set };
}

// An overlay appended to body so it sits over everything. onClose runs on every close, however it was triggered.
export function modal(t, title, kids, onClose) {
  const closeBtn = el("button", { type: "button", className: "panel-close", textContent: "×", ariaLabel: t("close") });
  const heading = el("h2", { className: "panel-title", textContent: title });
  const overlay = el("div", { className: "overlay" }, el("div", { className: "panel", role: "dialog", ariaModal: "true" },
    el("div", { className: "panel-header" }, heading, closeBtn), ...kids));
  const close = () => { overlay.classList.remove("open"); onClose?.(); };
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && overlay.classList.contains("open")) close(); });
  document.body.append(overlay);
  return { open: () => overlay.classList.add("open"), close, setTitle: (text) => { heading.textContent = text; } };
}
