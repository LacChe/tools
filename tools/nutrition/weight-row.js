// The Day page's weight input and note for one date. Each change saves; clearing the weight deletes the record.
import { displayWeight, toKg } from "./units.js?v=3";
import { el } from "./fields.js?v=5";
import { parseNum } from "../../shared/numbers.js";

export function mountWeightRow(root, ctx) {
  const { store, cache, t, prefs } = ctx;
  let date = null, record = null; // the date the fields belong to, and its saved weight if any
  let queue = Promise.resolve(); // writes run one at a time, in the order they were made

  const value = el("input", { type: "text", inputMode: "decimal", autocomplete: "off", enterKeyHint: "done", className: "weight-input" });
  const unit = el("span");
  const noteBtn = el("button", { type: "button", className: "note-btn" });
  const note = el("input", { type: "text", maxLength: 200, autocomplete: "off", enterKeyHint: "done", className: "note-input",
    placeholder: t("note"), ariaLabel: t("note"), hidden: true });
  const error = el("p", { className: "error", role: "alert" });
  root.replaceChildren(el("label", { className: "weight-label" }, el("span", { textContent: t("weight") }), value, unit), noteBtn, note, error);

  const shownValue = () => (record ? String(displayWeight(record.weight_kg, prefs.getSystem())) : "");
  const drawNoteButton = () => {
    noteBtn.textContent = t(note.value.trim() ? "noteSet" : "addNote");
    noteBtn.setAttribute("aria-expanded", String(!note.hidden));
  };
  function fill() {
    value.value = shownValue();
    note.value = record?.note ?? "";
    drawNoteButton();
  }

  // Takes the fields as they are now, so a save still lands on its own date if the page moves on meanwhile.
  function save() {
    const day = date, before = record, text = value.value.trim(), words = note.value.trim();
    const system = prefs.getSystem();
    const number = parseNum(text);
    error.textContent = "";
    drawNoteButton();
    if (text === "" && !before) { if (words) error.textContent = t("noteNeedsWeight"); return; }
    if (text !== "" && !(number > 0 && toKg(number, system) < 1000)) { error.textContent = t("badWeight"); return; }
    // An untouched value keeps its stored kg: converting the rounded pounds back would shift it.
    const kg = text === "" ? null : text === shownValue() ? before.weight_kg : toKg(number, system);
    const next = kg === null ? null : { entry_date: day, weight_kg: kg, note: words || null };
    record = next;
    if (!next) { note.value = ""; drawNoteButton(); }
    queue = queue.then(async () => {
      try {
        if (next) await store.setWeight(day, kg, words);
        else await store.deleteWeight(day);
        cache.put(`nutrition.data.weight.${day}`, next ? [next] : []);
        ctx.changed();
      } catch (e) {
        if (date !== day) return;
        record = before; // not saved: the typed text stays, so changing it again retries
        error.textContent = t("saveFail", { msg: e.message });
      }
    });
  }

  for (const input of [value, note]) {
    input.addEventListener("change", save);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") input.blur(); });
  }
  noteBtn.addEventListener("click", () => {
    note.hidden = !note.hidden;
    drawNoteButton();
    if (!note.hidden) note.focus();
  });

  return {
    async show(day) {
      const moved = day !== date;
      if (moved) {
        date = day;
        record = null;
        fill();
        note.hidden = true;
        error.textContent = "";
        drawNoteButton();
        value.disabled = note.disabled = true; // nothing can be typed before this date's weight has loaded
      }
      unit.textContent = t(prefs.getSystem() === "us" ? "unit_lb" : "unit_kg");
      try {
        await queue;
        await cache.cached(`nutrition.data.weight.${day}`, () => store.weights(day, day), ([row]) => {
          if (date !== day) return;
          // Leave a field alone while someone is typing in it.
          if (!root.contains(document.activeElement)) { record = row ?? null; fill(); }
          value.disabled = note.disabled = false;
        });
      } catch (e) {
        if (date === day) error.textContent = e.message;
      }
    },
  };
}
