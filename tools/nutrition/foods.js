// All foods: search the saved foods, pick one to add, or create, edit and delete them.
// The list and the form are two sheets; one closes before the other opens.
import { formatQty } from "./units.js?v=3";
import { entryFields, guard, deleteButton, sheet } from "./fields.js?v=7";
import { el } from "../../shared/dom.js";

export function createFoods(ctx, { onPick, onChanged }) {
  const { store, t } = ctx;
  let foods = [], editing = null;

  const search = el("input", { type: "search", ariaLabel: t("searchFoods"), placeholder: t("searchFoods") });
  const list = el("div", { className: "food-list" });
  const listError = el("p", { className: "error", role: "alert" });
  const newBtn = el("button", { type: "button", className: "primary sheet-action", textContent: t("newFood") });
  const listSheet = sheet(t, t("allFoods"), [el("div", { className: "stack" }, search,
    el("p", { className: "hint", textContent: t("foodsHint") }), listError, list, newBtn)]);

  const form = entryFields(t, { nameRequired: true });
  const saveBtn = el("button", { type: "submit", className: "primary", textContent: t("save") });
  const del = deleteButton(t, () => write(del.button, () => store.deletePreset(editing)));
  const formError = el("p", { className: "error", role: "alert" });
  const formEl = el("form", { className: "stack", noValidate: true }, ...form.nodes, formError, saveBtn, del.button);
  const formSheet = sheet(t, "", [formEl], del.reset);

  function draw() {
    const q = search.value.trim().toLowerCase();
    const shown = foods.filter((p) => p.name.toLowerCase().includes(q));
    if (!shown.length) { list.replaceChildren(el("p", { className: "empty", textContent: t(foods.length ? "noMatch" : "noFoods") })); return; }
    list.replaceChildren(...shown.map((p) => {
      const qty = p.qty_value == null ? "" : ` · ${formatQty(p.qty_value, p.qty_unit, t)}`;
      const pick = el("button", { type: "button", className: "food-pick", textContent: p.name + qty });
      const edit = el("button", { type: "button", className: "food-edit", textContent: "✎", ariaLabel: t("editNamed", { name: p.name }) });
      pick.addEventListener("click", () => { listSheet.close(); onPick(p); });
      edit.addEventListener("click", () => openForm(p));
      return el("div", { className: "food-row" }, pick, edit);
    }));
  }

  async function openList() {
    listError.textContent = "";
    try { foods = await store.presets(); } catch (e) { foods = []; listError.textContent = e.message; }
    draw();
    listSheet.open();
  }

  function openForm(food) {
    listSheet.close();
    editing = food;
    form.set(food);
    formError.textContent = "";
    del.button.hidden = !food; // a new food has nothing to delete
    formSheet.setTitle(t(food ? "editFood" : "newFoodTitle"));
    formSheet.open();
  }

  const write = (button, job) => guard(t, button, formError, async () => {
    await job();
    formSheet.close();
    ctx.changed();
    await onChanged();
    await openList();
  });

  formEl.addEventListener("submit", (e) => {
    e.preventDefault();
    const r = form.read();
    if (r.error) { formError.textContent = r.error; return; }
    write(saveBtn, () => store.savePreset(r.fields, editing));
  });
  newBtn.addEventListener("click", () => openForm(null));
  search.addEventListener("input", draw);

  return { open() { search.value = ""; return openList(); } };
}
