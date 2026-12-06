// The amount sheet: how much of a saved food to add, with shortcuts and live macros.
import { kcal } from "./macros.js?v=3";
import { formatAmount, formatQty } from "./units.js?v=3";
import { checkAmount, shortcutAmounts, startAmount } from "./rules.js?v=1";
import { el, field, guard, sheet } from "./fields.js?v=4";
import { round } from "../../shared/numbers.js";

const SHORTCUTS = [0.5, 1, 2]; // servings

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

  const read = () => checkAmount(preset, input.value); // the typed amount and the entry it would add, or null
  function draw() {
    const r = read();
    for (const b of shortcuts.children) b.setAttribute("aria-pressed", String(r?.amount === Number(b.dataset.amount)));
    if (!r) { preview.textContent = ""; return; }
    const f = r.fields;
    preview.textContent = `${show(r.amount)} · ${t("protein")} ${round(f.protein, 1)} · ${t("fat")} ${round(f.fat, 1)} · ` +
      `${t("carbs")} ${round(f.carbs, 1)} · ${Math.round(kcal(f))} ${t("kcal")}`;
  }

  function shortcut(amount) {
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
      input.value = formatAmount(startAmount(preset), unit());
      shortcuts.replaceChildren(...shortcutAmounts(preset, SHORTCUTS).map(shortcut));
      addBtn.textContent = t(getDate() === today() ? "addToday" : "add");
      error.textContent = "";
      draw();
      dialog.open();
    },
  };
}
