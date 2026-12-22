// The entry form: one day at a time. A day with an entry always shows its saved values.
import { today } from "../../shared/dates.js";
import { t } from "./i18n.js?v=7";
import { FLOWS, PAINS } from "./rules.js?v=4";

// One form, used both at the top of the page and in the day panel (it is moved there and back).
// onChange runs after a save or a delete.
export function createEditor(store, onChange) {
  const $ = (id) => document.getElementById(id);
  const date = $("fDate");
  const note = $("fNote");
  const save = $("saveBtn");
  const clear = $("clearBtn");
  let busy = false;
  let armed = false; // Clear day needs a second tap
  let seen = null; // the version of the day the form was filled from: a save builds on this one
  let dirty = false; // something was typed or chosen since
  let tickTimer;
  const tick = (on) => {
    clearTimeout(tickTimer);
    save.classList.toggle("done", on);
    if (on) tickTimer = setTimeout(() => tick(false), 1200);
  };

  // A joined row of buttons with one choice. With "optional", tapping the choice again clears it.
  function segmented(id, values, prefix, optional) {
    let value = null;
    const buttons = values.map((v) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = t(`${prefix}_${v}`);
      b.addEventListener("click", () => { dirty = true; set(optional && value === v ? null : v); });
      return b;
    });
    const set = (v) => {
      value = v;
      buttons.forEach((b, i) => b.setAttribute("aria-pressed", String(values[i] === v)));
    };
    $(id).append(...buttons);
    return { get: () => value, set };
  }
  const flow = segmented("fFlow", FLOWS, "flow", false);
  const pain = segmented("fPain", PAINS, "pain", true);

  const message = (error = "") => { $("formError").textContent = error; };
  const disarm = () => { armed = false; clear.textContent = t("clearDay"); };
  const valid = () => date.value !== "" && date.value <= today();

  // Puts the saved values (or the defaults) for the chosen date into the form.
  async function show() {
    date.max = today();
    const chosen = date.value;
    const entry = store.entries.get(chosen);
    seen = store.version(chosen);
    dirty = false;
    flow.set(entry?.flow ?? "none");
    pain.set(entry?.pain ?? null);
    note.value = entry?.note ?? "";
    clear.hidden = !entry;
    disarm();
    message();
    save.disabled = true;
    const unreadable = valid() && await store.isUnreadable(chosen);
    if (date.value !== chosen) return; // another date was picked meanwhile
    save.disabled = busy || unreadable;
    if (unreadable) message(t("dayUnreadable"));
  }

  // Runs a save or delete with the form locked. What was typed stays if it fails.
  async function run(action) {
    busy = true;
    message();
    for (const el of $("entryForm").elements) el.disabled = true;
    let error = "";
    let reload = false;
    let saved = false;
    try {
      ({ error = "", reload = false, saved = false } = await action(date.value));
    } catch (e) {
      error = e.message === "unreadable" ? t("dayUnreadable") : t("saveFail", { msg: e.message });
    }
    for (const el of $("entryForm").elements) el.disabled = false;
    busy = false;
    if (reload) {
      onChange();
      await show();
    }
    disarm();
    message(error);
    if (saved) tick(true);
  }

  $("entryForm").addEventListener("submit", (e) => {
    e.preventDefault();
    if (busy) return;
    if (!valid()) return message(t("badDate"));
    run(async (day) => {
      await store.save(day, { flow: flow.get(), pain: pain.get(), note: note.value }, seen);
      return { reload: true, saved: true };
    });
  });
  clear.addEventListener("click", () => {
    if (!armed) {
      armed = true;
      clear.textContent = t("deleteArm");
      return;
    }
    run(async (day) => { await store.remove(day, seen); return { reload: true }; });
  });
  date.addEventListener("change", () => { tick(false); show(); });
  note.addEventListener("input", () => { dirty = true; });
  // The app can stay open past midnight.
  date.value = today();
  show();

  return {
    isBusy: () => busy,
    // The entries changed: show the new values, unless something is being typed.
    refresh: () => { if (!busy && !dirty && store.version(date.value) !== seen) show(); },
    date: () => date.value,
    open: (day) => { tick(false); date.max = today(); date.value = day; return show(); },
    // A new day has started: move on if the form was still showing the old today.
    newDay: (previous) => {
      date.max = today();
      if (date.value === previous && !busy) { date.value = today(); show(); }
    },
  };
}
