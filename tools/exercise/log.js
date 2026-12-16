// Log tab: record a day's sets. Every set is saved the moment it is added.
// This file owns the day on screen; the set dialog is set-form.js and the routine drafts are drafts.js.
import { sb } from "../../auth.js";
import { applyDay } from "./day-changes.js?v=1";
import { state, catalogById } from "./state.js";
import { t, getLang } from "./i18n.js";
import { pickExercise, resetRecents } from "./picker.js";
import { openCreateRoutine } from "./routines.js";
import { createSetForm } from "./set-form.js?v=1";
import { createDrafts } from "./drafts.js?v=1";
import { today, addDays, parseISO } from "../../shared/dates.js";
import { units, toDisplayWeight, fromDisplayWeight } from "./common.js";
import { parseNum } from "../../shared/numbers.js";
import { clampToToday, setText as setTextOf, summarize as summarizeOf } from "./logic.js?v=2";
import { exName } from "./names.js";
import { changedFields } from "../../shared/db.js";

const $ = (id) => document.getElementById(id);
// History updates its list from this payload instead of refetching.
const changed = () => document.dispatchEvent(new CustomEvent("exercise:changed", {
  detail: { date: cur.date, sets: cur.sets.slice(), session: cur.session },
}));

// Day state ------------------------------------------------------------------------------------
let cur = { date: null, session: null, sets: [], drafts: [] };
let loadSeq = 0;
const lastCache = new Map(); // "exerciseId|date" -> sets of that exercise's previous session

const showError = (msg) => { $("logError").textContent = msg; };
// A change on `date` can only affect "last time" lookups made for later days.
const bumpCaches = (date) => {
  for (const k of [...lastCache.keys()]) if (k.split("|")[1] > date) lastCache.delete(k);
  resetRecents();
};

const hashDate = () => {
  const m = /^#log\?date=(\d{4}-\d{2}-\d{2})$/.exec(location.hash);
  return m ? m[1] : null;
};
const setHash = (date) => {
  const view = location.hash.slice(1).split("?")[0];
  if (view && view !== "log") return; // another tab is showing: leave the hash alone
  try { history.replaceState(null, "", date === today() ? "#log" : `#log?date=${date}`); } catch { /* ignore */ }
};

// Formatting -----------------------------------------------------------------------------------
const sideLabel = (side) => (side === "left" ? t("sideLeft") : side === "right" ? t("sideRight") : "");
const words = () => ({ side: sideLabel, warmup: t("warmupTag") });
const setText = (s) => setTextOf(s, words());
const summarize = (sets) => summarizeOf(sets, words());

// Data -----------------------------------------------------------------------------------------
// The user's previous session of an exercise before `date`: its sets, or [] when there is none.
// The request itself is cached, so the hints and the routine drafts share one lookup.
const lastSession = (exId, date) => {
  const key = `${exId}|${date}`;
  if (lastCache.has(key)) return lastCache.get(key);
  const request = sb.from("exercise_sessions")
    .select("entry_date, exercise_sets!inner(*)")
    .eq("exercise_sets.exercise_id", exId).lt("entry_date", date)
    .order("entry_date", { ascending: false }).limit(1)
    .then(({ data, error }) => {
      if (error) { console.warn("last session lookup failed", error.message); lastCache.delete(key); return []; }
      return (data[0]?.exercise_sets ?? []).slice().sort((a, b) => a.position - b.position);
    });
  lastCache.set(key, request);
  return request;
};

// The day's session with its sets, or null: the server's, with unsent changes made (day-changes.js).
const fetchDay = async (date) => {
  const { data, error } = await sb.from("exercise_sessions").select("*, exercise_sets(*)").eq("entry_date", date).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
};
const day = state.live({
  name: () => `exercise.data.day.${cur.date}`, load: () => fetchDay(cur.date), empty: () => null,
  apply: (row, changes) => applyDay(row, cur.date, changes),
  draw: (row) => {
    const { exercise_sets: sets = [], ...session } = row ?? {};
    cur = { ...cur, session: row ? session : null, sets };
    render();
    fillLastTimes(loadSeq);
    drafts.build();
  },
});
// Queues a save about the day on screen. The screen is redrawn before this returns.
const change = (label, fields) => state.save({ app: "exercise", date: cur.date, label: `${cur.date} · ${label}`, ...fields });

const load = async (date) => {
  date = clampToToday(date, today()); // no logging in the future
  const seq = ++loadSeq;
  cur = { date, session: null, sets: [], drafts: [] };
  drafts.cancel();
  $("logDate").value = date;
  $("logDate").max = today();
  $("logNext").disabled = date >= today();
  $("logWeekday").textContent = new Intl.DateTimeFormat(getLang() === "zh" ? "zh-CN" : "en", { weekday: "long" }).format(parseISO(date));
  setHash(date);
  showError("");
  $("logRetry").hidden = true;
  try {
    await day.refresh(); // a day seen before shows from the device first
  } catch (e) {
    if (seq === loadSeq) failLoad(e.message);
  }
};

const failLoad = (msg) => {
  cur.sets = [];
  render();
  showError(t("loadDayFail", { msg }));
  $("logRetry").hidden = false;
};

// Rendering ------------------------------------------------------------------------------------
const lastEls = new Map(); // exerciseId -> the "Last time" paragraphs on screen

const render = () => {
  const byId = catalogById();
  const frag = document.createDocumentFragment();
  lastEls.clear();
  const counts = new Map();
  let group = null;
  for (const s of cur.sets) {
    if (!group || group.exId !== s.exercise_id) {
      group = { exId: s.exercise_id, el: document.createElement("div") };
      group.el.className = "log-group";
      const head = document.createElement("div");
      head.className = "log-head";
      const name = document.createElement("span");
      name.className = "log-name";
      name.textContent = exName(byId.get(s.exercise_id));
      const add = document.createElement("button");
      add.type = "button";
      add.textContent = t("addSet");
      const exId = s.exercise_id;
      add.addEventListener("click", () => openSetForm({ mode: "add", exId, prefill: true }));
      head.append(name, add);
      const last = document.createElement("p");
      last.className = "log-last";
      if (!lastEls.has(exId)) lastEls.set(exId, []);
      lastEls.get(exId).push(last);
      group.el.append(head, last);
      frag.append(group.el);
    }
    const n = (counts.get(s.exercise_id) ?? 0) + 1;
    counts.set(s.exercise_id, n);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "log-set" + (s.is_warmup ? " warm" : "");
    const num = document.createElement("span");
    num.className = "n";
    num.textContent = t("setN", { n });
    const txt = document.createElement("span");
    txt.textContent = setText(s);
    b.append(num, txt);
    b.addEventListener("click", () => openSetForm({ mode: "edit", set: s }));
    group.el.append(b);
  }
  $("logList").replaceChildren(frag);
  $("logEmpty").hidden = cur.sets.length > 0;

  $("sessionBox").hidden = !cur.session;
  if (cur.session) {
    $("sBody").value = cur.session.bodyweight == null ? "" : String(toDisplayWeight(cur.session.bodyweight));
    $("sNotes").value = cur.session.notes ?? "";
  }
  $("sBody").setAttribute("aria-label", `${t("bodyweight")} (${units.weight})`);
  $("logSaveRt").hidden = !cur.sets.length;
  drafts.render();
};

const fillLastTimes = async (seq) => {
  await Promise.all([...lastEls.keys()].map(async (exId) => {
    const sets = await lastSession(exId, cur.date);
    if (seq !== loadSeq || !sets.length) return;
    for (const el of lastEls.get(exId) ?? []) el.textContent = t("lastTime", { text: summarize(sets) });
  }));
};

// Session fields (body weight, notes) --------------------------------------------------------------
const saveSession = () => {
  if (!cur.session) return;
  const raw = parseNum($("sBody").value);
  if (Number.isNaN(raw)) return showError(t("badNumber", { metric: t("bodyweight") }));
  showError("");
  const values = changedFields(cur.session, { bodyweight: raw == null ? null : fromDisplayWeight(raw), notes: $("sNotes").value.trim() || null });
  if (Object.keys(values).length) change(t("bodyweight"), { op: "update", table: "exercise_sessions", values, match: { entry_date: cur.date } });
};
$("sBody").addEventListener("change", saveSession);
$("sNotes").addEventListener("change", saveSession);

// Add exercise ---------------------------------------------------------------------------------
$("logAdd").addEventListener("click", async () => {
  const ex = await pickExercise();
  if (ex) openSetForm({ mode: "add", exId: ex.id });
});

// Saving a new set (shared by the form and by ticking a routine draft) ----------------------------
const addSet = (exId, v) => {
  const client_id = crypto.randomUUID();
  change(exName(catalogById().get(exId)), {
    op: "rpc", fn: "exercise_add_set_once", makes: client_id,
    args: {
      p_client_id: client_id, p_entry_date: cur.date, p_exercise_id: exId, p_reps: v.reps, p_weight: v.weight,
      p_duration_sec: v.duration_sec, p_distance_m: v.distance_m, p_side: v.side, p_is_warmup: v.is_warmup,
    },
  });
  bumpCaches(cur.date);
  changed();
};

// The set dialog and the routine drafts live in their own files.
const openSetForm = createSetForm({
  day: () => cur, lastSession, addSet, change, showError,
  edited: () => { bumpCaches(cur.date); changed(); },
});
const drafts = createDrafts({ day: () => cur, lastSession, addSet, change, setText, openSetForm, showError });

// "Save as routine": each distinct exercise of the day in order, with its (non-warm-up) set count.
$("logSaveRt").addEventListener("click", () => {
  const counts = new Map();
  for (const s of cur.sets) counts.set(s.exercise_id, (counts.get(s.exercise_id) ?? 0) + (s.is_warmup ? 0 : 1));
  openCreateRoutine([...counts].map(([exercise_id, n]) => ({ exercise_id, sets: Math.max(1, n) })));
});

// Date bar and wiring --------------------------------------------------------------------------
$("logRetry").addEventListener("click", () => load(cur.date));
$("logPrev").addEventListener("click", () => load(addDays(cur.date, -1)));
$("logNext").addEventListener("click", () => load(addDays(cur.date, 1)));
$("logDate").addEventListener("change", () => { if ($("logDate").value) load($("logDate").value); });
// The server has a queued change: "last time", History and Progress can read it now.
document.addEventListener("outbox:sent", ({ detail }) => {
  if (detail.app !== "exercise" || !detail.date) return;
  bumpCaches(detail.date);
  if (detail.date === cur.date) changed();
});
window.addEventListener("hashchange", () => { const d = hashDate(); if (d && d !== cur.date) load(d); });

document.addEventListener("exercise:catalog", () => { render(); fillLastTimes(loadSeq); drafts.build(); });
document.addEventListener("exercise:routines", () => { drafts.build(); });
document.addEventListener("exercise:units", () => { render(); });

load(hashDate() ?? today());
