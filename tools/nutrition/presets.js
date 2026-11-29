// The presets view: fixed values to add in one tap, most recently used first.
// Adding an entry from a preset happens in the day view's picker, not here.
// Gets the store through ctx; must not import the store or any other view.
import { formatQty } from "./units.js?v=1";
import { el, entryFields, modal } from "./fields.js?v=1";
import { round } from "../../shared/numbers.js";

const LONG = 8; // a list longer than this gets a search box

export function mount(root, ctx) {
  const { store, t } = ctx;
  let presets = [], loaded = false, editing = null, armTimer = null;

  const addBtn = el("button", { type: "button", className: "toggle-btn", textContent: t("addPreset") });
  const search = el("input", { type: "search", ariaLabel: t("searchPresets"), placeholder: t("searchPresets"), className: "search" });
  const list = el("div", { className: "entries" });
  const listError = el("p", { className: "error", role: "alert" });
  root.replaceChildren(addBtn, search, listError, list);

  const form = entryFields(t, { nameRequired: true });
  const saveBtn = el("button", { type: "submit", textContent: t("save") });
  const delBtn = el("button", { type: "button", className: "danger-btn", textContent: t("delete") });
  const formError = el("p", { className: "error", role: "alert" });
  const formEl = el("form", { className: "stack", noValidate: true }, ...form.nodes, saveBtn, delBtn, formError);
  const resetDelete = () => { clearTimeout(armTimer); delete delBtn.dataset.armed; delBtn.textContent = t("delete"); };
  const dialog = modal(t, "", [formEl], () => { resetDelete(); editing = null; });

  function open(preset) {
    editing = preset;
    form.set(preset);
    formError.textContent = "";
    delBtn.hidden = !preset; // a new preset has nothing to delete
    dialog.setTitle(t(preset ? "editPreset" : "addPreset"));
    dialog.open();
  }

  function draw() {
    const q = search.value.trim().toLowerCase();
    search.hidden = presets.length <= LONG;
    const shown = presets.filter((p) => p.name.toLowerCase().includes(q));
    if (!shown.length) { list.replaceChildren(el("p", { className: "empty", textContent: t(presets.length ? "noMatch" : "noPresets") })); return; }
    list.replaceChildren(...shown.map((p) => {
      const qty = p.qty_value == null ? "" : ` · ${formatQty(p.qty_value, p.qty_unit, t)}`;
      const row = el("button", { type: "button", className: "entry-row" },
        el("span", { className: "entry-name", textContent: p.name + qty }),
        el("span", { className: "entry-macros", textContent: `${round(p.protein, 1)} / ${round(p.fat, 1)} / ${round(p.carbs, 1)}` }));
      row.addEventListener("click", () => open(p));
      return row;
    }));
  }

  async function refresh() {
    try {
      presets = await store.presets();
      loaded = true;
      listError.textContent = "";
      draw();
    } catch (e) { listError.textContent = e.message; }
  }

  // Runs a write with the button disabled, so a double tap cannot add twice.
  async function write(button, job) {
    formError.textContent = "";
    button.disabled = true;
    try { await job(); dialog.close(); ctx.changed(); await refresh(); } catch (e) { formError.textContent = t("saveFail", { msg: e.message }); } finally { button.disabled = false; }
  }

  formEl.addEventListener("submit", (e) => {
    e.preventDefault();
    const r = form.read();
    if (r.error) { formError.textContent = r.error; return; }
    write(saveBtn, () => store.savePreset(r.fields, editing?.id));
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
    write(delBtn, () => store.deletePreset(id));
  });

  addBtn.addEventListener("click", () => open(null));
  search.addEventListener("input", draw);

  return { show() { return loaded ? undefined : refresh(); }, refresh };
}
