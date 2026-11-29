// The amount sheet: how much of a saved food to add, with shortcuts and live macros.
import { kcal, scalePreset } from "./macros.js?v=3";
import { formatAmount, formatQty, parseAmount } from "./units.js?v=2";
import { el, field, guard, sheet } from "./fields.js?v=3";
import { round } from "../../shared/numbers.js";

const SHORTCUTS = [0.5, 1, 2]; // servings
const MAX = 100000; // an amount or macro must be below this
const MAX_TIMES = 1000; // for a food without a quantity, the amount is a multiplier

export function createAmountSheet(ctx, { getDate, onAdded }) {
  const { store, t, today } = ctx;
  let preset = null;
  const unit = () => preset.qty_unit ?? "serving"; // multipliers read as fractions, like servings

  const input = el("input", { type: "text", inputMode: "decimal", autocomplete: "off", className: "amount-input" });
  const unitText = el("span", { className: "amount-unit" });
  const amountField = field("", el("div", { className: "amount-row" }, input, unitText));
  const shortcuts = el("div", { className: "shortcuts" });
  const preview = el("p", { className: "preview" });
  const addBtn = el("button", { type: "submit", className: "primary" });
  const error = el("p", { className: "error", role: "alert" });
  const form = el("form", { className: "stack", noValidate: true }, amountField, shortcuts, preview, error, addBtn);
  const dialog = sheet(t, "", [form]);

  const show = (amount) => (preset.qty_value == null ? `${formatAmount(amount, unit())}×` : formatQty(amount, preset.qty_unit, t));

  // The typed amount and the entry it would add, or null when it cannot be added.
  function read() {
    const amount = round(parseAmount(input.value) ?? 0, 3); // 3 decimals, as the database keeps
    if (!(amount > 0) || amount >= (preset.qty_value == null ? MAX_TIMES : MAX)) return null;
    const fields = scalePreset(preset, amount);
    const tooBig = [fields.protein, fields.fat, fields.carbs, fields.qty_value ?? 0].some((n) => n >= MAX);
    return tooBig ? null : { amount, fields };
  }

  function draw() {
    const r = read();
    for (const b of shortcuts.children) b.setAttribute("aria-pressed", String(r?.amount === Number(b.dataset.amount)));
    if (!r) { preview.textContent = ""; return; }
    const f = r.fields;
    preview.textContent = `${show(r.amount)} · ${t("protein")} ${round(f.protein, 1)} · ${t("fat")} ${round(f.fat, 1)} · ` +
      `${t("carbs")} ${round(f.carbs, 1)} · ${Math.round(kcal(f))} ${t("kcal")}`;
  }

  function shortcut(times) {
    const amount = round((preset.qty_value ?? 1) * times, 3);
    const text = formatAmount(amount, unit()) + (preset.qty_value == null ? "×" : "");
    const b = el("button", { type: "button", textContent: text });
    b.dataset.amount = amount;
    b.addEventListener("click", () => { input.value = formatAmount(amount, unit()); error.textContent = ""; draw(); });
    return b;
  }

  input.addEventListener("input", () => { error.textContent = ""; draw(); });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const r = read();
    if (!r) { error.textContent = t("badAmount"); return; }
    guard(t, addBtn, error, async () => {
      await store.addEntry({ entry_date: getDate(), name: preset.name, ...r.fields });
      // The entry is in. Failing to remember the amount must not invite a second add.
      await store.touchPreset(preset.id, r.amount).catch(() => {});
      dialog.close();
      ctx.changed();
      await onAdded();
    });
  });

  return {
    open(chosen) {
      preset = chosen;
      dialog.setTitle(preset.name);
      const last = preset.last_amount;
      amountField.firstChild.textContent = last == null ? t("amount") : t("amountLast", { amount: show(last) });
      unitText.textContent = preset.qty_value == null ? "×" : t(`unit_${preset.qty_unit}`);
      input.value = formatAmount(last ?? preset.qty_value ?? 1, unit());
      shortcuts.replaceChildren(...SHORTCUTS.map(shortcut));
      addBtn.textContent = t(getDate() === today() ? "addToday" : "add");
      error.textContent = "";
      draw();
      dialog.open();
    },
  };
}
