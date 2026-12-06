// The sheets for typing an entry by hand and for editing or deleting a logged one.
import { el, entryFields, guard, deleteButton, sheet } from "./fields.js?v=4";

export function createEntrySheet(ctx, { getDate, onChanged }) {
  const { store, t, today } = ctx;
  let editing = null;

  const done = async () => { ctx.changed(); await onChanged(); };

  // Manual: macros first, name and quantity folded away.
  const manual = entryFields(t, { fold: true });
  const alsoSave = el("input", { type: "checkbox" });
  const addBtn = el("button", { type: "submit", className: "primary" });
  const addError = el("p", { className: "error", role: "alert" });
  const addForm = el("form", { className: "stack", noValidate: true }, ...manual.nodes,
    el("label", { className: "check" }, alsoSave, t("alsoSave")), addError, addBtn);
  const addSheet = sheet(t, t("manualTitle"), [addForm]);

  const edit = entryFields(t);
  const saveBtn = el("button", { type: "submit", className: "primary", textContent: t("save") });
  const editError = el("p", { className: "error", role: "alert" });
  const del = deleteButton(t, () => guard(t, del.button, editError, async () => {
    await store.deleteEntry(editing.id);
    editSheet.close();
    await done();
  }));
  const editForm = el("form", { className: "stack", noValidate: true }, ...edit.nodes, editError, saveBtn, del.button);
  const editSheet = sheet(t, t("editEntry"), [editForm], del.reset);

  // The entry is already in when this runs, so a failure is reported without keeping the form to resend.
  async function saveFood(fields) {
    try {
      const food = await store.savePreset(fields);
      await store.touchPreset(food.id, fields.qty_value ?? 1);
    } catch (e) {
      alert(t("foodNotSaved", { msg: e.message }));
    }
  }

  addForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const r = manual.read();
    const error = r.error ?? (alsoSave.checked && !r.fields.name ? t("badName") : null);
    if (error) {
      addError.textContent = error;
      if (error !== t("badMacros")) manual.unfold(); // show the field that needs fixing
      return;
    }
    guard(t, addBtn, addError, async () => {
      await store.addEntry({ entry_date: getDate(), ...r.fields });
      addSheet.close();
      if (alsoSave.checked) await saveFood(r.fields);
      await done();
    });
  });

  editForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const r = edit.read();
    if (r.error) { editError.textContent = r.error; return; }
    guard(t, saveBtn, editError, async () => {
      await store.updateEntry(editing.id, r.fields);
      editSheet.close();
      await done();
    });
  });

  return {
    openNew() {
      manual.set(null);
      alsoSave.checked = false;
      addError.textContent = "";
      addBtn.textContent = t(getDate() === today() ? "addToday" : "add");
      addSheet.open();
    },
    openEdit(entry) {
      editing = entry;
      edit.set(entry);
      editError.textContent = "";
      editSheet.open();
    },
  };
}
