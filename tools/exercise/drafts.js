// A day's routine: the draft rows still to do, and picking a routine to start. Drafts are never stored.
import { state, catalogById } from "./state.js";
import { t, nameOf } from "./i18n.js";
import { exName } from "./names.js";

const $ = (id) => document.getElementById(id);

// day(): the day on screen; its drafts are kept in day().drafts.
export function createDrafts({ day, lastSession, addSet, change, setText, openSetForm, showError }) {
  const open = (id) => $(id).classList.add("open");
  const close = (id) => $(id).classList.remove("open");
  let draftSeq = 0; // a newer build, or a change of day, makes an older one give up

  const FIELD = { reps: "reps", weight: "weight", duration: "duration_sec", distance: "distance_m" };
  const draftValues = (set) => ({
    reps: set?.reps ?? null, weight: set?.weight ?? null, duration_sec: set?.duration_sec ?? null,
    distance_m: set?.distance_m ?? null, side: set?.side ?? null, is_warmup: false,
  });
  const complete = (ex, v) => ex.required_metrics.every((m) => v[FIELD[m]] != null);
  const currentRoutine = () => (day().session?.routine_id != null ? state.routines.find((r) => r.id === day().session.routine_id) ?? null : null);

  // Draft rows for the day's routine: what is left of each exercise's target sets, pre-filled from
  // the user's last session of it. Drafts are never stored; ticking one saves it as a real set.
  const buildDrafts = async () => {
    const mySeq = ++draftSeq;
    const routine = currentRoutine();
    const out = [];
    if (routine) {
      const byId = catalogById();
      routine.items.forEach((item) => { if (byId.has(item.exercise_id)) lastSession(item.exercise_id, day().date); }); // all at once
      for (const item of routine.items) {
        const ex = byId.get(item.exercise_id);
        if (!ex || ex.archived) continue; // missing or archived exercises are skipped
        const logged = day().sets.filter((s) => s.exercise_id === ex.id).length;
        const remaining = Math.max(0, (Number(item.sets) || 0) - logged);
        if (!remaining) continue;
        const hist = await lastSession(ex.id, day().date);
        if (mySeq !== draftSeq) return;
        out.push({ exId: ex.id, rows: Array.from({ length: remaining }, (_, k) => draftValues(hist[logged + k] ?? hist.at(-1) ?? null)) });
      }
    }
    if (mySeq !== draftSeq) return;
    day().drafts = out;
    renderDrafts();
  };

  const renderDrafts = () => {
    const host = $("logDrafts");
    const routine = currentRoutine();
    host.hidden = !day().drafts.length;
    if (!day().drafts.length) { host.replaceChildren(); return; }
    const byId = catalogById();
    const frag = document.createDocumentFragment();
    const title = document.createElement("h2");
    title.className = "sec-title";
    title.textContent = t("routineDrafts", { name: routine ? nameOf(routine) || t("unnamed") : "" });
    frag.append(title);
    for (const g of day().drafts) {
      const ex = byId.get(g.exId);
      const box = document.createElement("div");
      box.className = "log-group";
      const name = document.createElement("span");
      name.className = "log-name";
      name.textContent = exName(ex);
      box.append(name);
      g.rows.forEach((v) => {
        const row = document.createElement("div");
        row.className = "draft-row";
        const b = document.createElement("button");
        b.type = "button";
        b.className = "log-set draft";
        const ok = complete(ex, v);
        b.textContent = ok ? setText(v) : t("draftEmpty");
        b.addEventListener("click", () => openSetForm({ mode: "add", exId: g.exId, fill: v }));
        const tick = document.createElement("button");
        tick.type = "button";
        tick.className = "tick-btn";
        tick.textContent = "✓";
        tick.setAttribute("aria-label", t("tickSet"));
        tick.addEventListener("click", () => {
          if (!ok) return openSetForm({ mode: "add", exId: g.exId, fill: v }); // needs values first
          tick.disabled = true;
          addSet(g.exId, v);
        });
        row.append(b, tick);
        box.append(row);
      });
      frag.append(box);
    }
    host.replaceChildren(frag);
  };

  const renderRoutinePick = () => {
    const items = state.routines.filter((r) => !r.archived).sort((a, b) => (nameOf(a) || "").localeCompare(nameOf(b) || ""));
    const frag = document.createDocumentFragment();
    for (const r of items) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ex-row";
      const n = document.createElement("span");
      n.className = "ex-name";
      n.textContent = nameOf(r) || t("unnamed");
      const m = document.createElement("span");
      m.className = "ex-meta";
      m.textContent = t("exerciseCount", { n: r.items.length });
      b.append(n, m);
      b.addEventListener("click", () => { close("rtPickOverlay"); startRoutine(r); });
      frag.append(b);
    }
    $("rtPickList").replaceChildren(frag);
    $("rtPickEmpty").hidden = items.length > 0;
  };
  $("logStart").addEventListener("click", () => { renderRoutinePick(); open("rtPickOverlay"); });

  // Upsert today's session with the routine (user_id is explicit so the insert path matches the unique key).
  const startRoutine = (routine) => {
    showError("");
    change(nameOf(routine) || t("unnamed"), {
      op: "upsert", table: "exercise_sessions", onConflict: "user_id,entry_date",
      values: { user_id: state.userId, entry_date: day().date, routine_id: routine.id },
    });
  };

  return { build: buildDrafts, render: renderDrafts, cancel: () => { draftSeq++; } };
}
