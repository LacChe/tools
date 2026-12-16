// The dialog for adding, editing and deleting one set. log.js owns the day; what this needs from it is passed in.
import { catalogById } from "./state.js";
import { t } from "./i18n.js";
import { METRICS, metricName, exName } from "./names.js";
import { units, toDisplayWeight, toDisplayDistance, fmtDuration } from "./common.js";
import { copySource, parseSet } from "./logic.js?v=2";
import { twoTap } from "../../shared/two-tap.js";
import { changedFields } from "../../shared/db.js";

const $ = (id) => document.getElementById(id);

// day(): the day on screen. edited(): call after a saved set was changed or removed.
// Returns openSetForm({ mode: "add" | "edit", exId, set, prefill, fill }).
export function createSetForm({ day, lastSession, addSet, change, edited, showError }) {
  const open = (id) => $(id).classList.add("open");
  const close = (id) => $(id).classList.remove("open");

  const fields = {}; // metric -> { wrap, input, toggle }
  let sf = null; // { mode, ex, date, set, copy }
  const del = twoTap({
    onArm: () => { $("setDelete").textContent = t("deleteArm"); },
    onDisarm: () => { $("setDelete").textContent = t("delete"); },
  });
  const resetArm = del.reset;

  const labelFor = (m) => {
    if (m === "weight") return `${metricName(m)} (${units.weight})`;
    if (m === "distance") return `${metricName(m)} (${units.distance})`;
    if (m === "duration") return `${metricName(m)} (m:ss)`;
    return metricName(m);
  };

  const buildFields = (ex) => {
    const frag = document.createDocumentFragment();
    for (const m of METRICS) {
      const required = ex.required_metrics.includes(m);
      if (!required && !ex.optional_metrics.includes(m)) continue;
      const wrap = document.createElement("label");
      wrap.className = "field";
      const span = document.createElement("span");
      span.textContent = labelFor(m);
      const input = document.createElement("input");
      input.type = "text";
      input.autocomplete = "off";
      input.inputMode = m === "reps" ? "numeric" : m === "duration" ? "text" : "decimal";
      wrap.append(span, input);
      fields[m] = { wrap, input, required };
      if (!required) {
        wrap.hidden = true;
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "neutral-btn";
        toggle.textContent = t("addMetric", { metric: metricName(m) });
        toggle.addEventListener("click", () => { wrap.hidden = false; toggle.hidden = true; input.focus(); });
        fields[m].toggle = toggle;
        frag.append(toggle);
      }
      frag.append(wrap);
    }
    $("setFields").replaceChildren(frag);
  };

  const reveal = (m) => { const f = fields[m]; if (f?.toggle) { f.wrap.hidden = false; f.toggle.hidden = true; } };

  // Fill the form from a stored set.
  const fillFrom = (s) => {
    const vals = {
      reps: s.reps == null ? "" : String(s.reps),
      weight: s.weight == null ? "" : String(toDisplayWeight(s.weight)),
      duration: s.duration_sec == null ? "" : fmtDuration(s.duration_sec),
      distance: s.distance_m == null ? "" : String(toDisplayDistance(s.distance_m)),
    };
    for (const m of Object.keys(fields)) {
      fields[m].input.value = vals[m];
      if (vals[m] !== "") reveal(m);
    }
    $("setSide").value = s.side ?? "";
    $("setWarm").checked = !!s.is_warmup;
  };

  async function openSetForm({ mode, exId, set, prefill, fill }) {
    const ex = catalogById().get(mode === "edit" ? set.exercise_id : exId);
    if (!ex) return showError(t("missingExercise"));
    sf = { mode, ex, date: day().date, set: set ?? null, copy: null };
    for (const k of Object.keys(fields)) delete fields[k];
    buildFields(ex);
    resetArm();
    $("setError").textContent = "";
    $("setTitle").textContent = t(mode === "edit" ? "editSetTitle" : "addSetTitle");
    $("setInfo").textContent = exName(ex);
    $("setSideWrap").hidden = !ex.unilateral;
    $("setSide").replaceChildren(new Option(t("sideNone"), ""), new Option(t("sideLeft"), "left"), new Option(t("sideRight"), "right"));
    $("setSide").value = "";
    $("setWarm").checked = false;
    $("setDelete").hidden = mode !== "edit";
    $("setCopy").hidden = true;
    $("setSave").textContent = t(mode === "edit" ? "save" : "saveSet");
    if (mode === "edit") fillFrom(set);

    // "Copy last set": the previous set of this exercise today, else from its last session.
    if (mode === "add") {
      sf.copy = copySource(day().sets, ex.id, []);
      if (!sf.copy) sf.copy = copySource([], ex.id, await lastSession(ex.id, sf.date));
      $("setCopy").hidden = !sf.copy;
      if (fill) fillFrom(fill);
      else if (prefill && sf.copy) fillFrom(sf.copy);
    }
    open("setOverlay");
  }

  $("setCopy").addEventListener("click", () => { if (sf?.copy) fillFrom(sf.copy); });

  // Reads the form. Returns { values } or { error }.
  const readForm = () => {
    const r = parseSet(
      Object.entries(fields).map(([metric, f]) => ({ metric, raw: f.input.value, shown: !f.wrap.hidden, required: f.required })),
      { unilateral: sf.ex.unilateral, side: $("setSide").value, warmup: $("setWarm").checked },
    );
    if (r.error) return { error: t(r.error, { metric: metricName(r.metric) }) };
    return r;
  };

  $("setForm").addEventListener("submit", (ev) => {
    ev.preventDefault();
    if (!sf) return;
    $("setError").textContent = "";
    const { values, error } = readForm();
    if (error) { $("setError").textContent = error; return; }
    close("setOverlay");
    if (sf.mode === "add") return addSet(sf.ex.id, values);
    const changedValues = changedFields(sf.set, values);
    if (!Object.keys(changedValues).length) return;
    change(exName(sf.ex), {
      op: "update", table: "exercise_sets", values: changedValues,
      match: { client_id: sf.set.client_id }, needs: [sf.set.client_id],
    });
    edited();
  });

  // Two-tap delete: the first tap arms it, the second within 4 seconds confirms.
  $("setDelete").addEventListener("click", () => {
    if (!sf || sf.mode !== "edit") return;
    if (!del.tap()) return;
    close("setOverlay");
    change(`× ${exName(sf.ex)}`, { op: "delete", table: "exercise_sets", match: { client_id: sf.set.client_id }, needs: [sf.set.client_id] });
    // An empty day should not linger (a started routine keeps its day).
    if (!day().sets.length && day().session && day().session.routine_id == null) {
      change("×", { op: "rpc", fn: "exercise_drop_empty_session", args: { p_entry_date: day().date } });
    }
    edited();
  });

  return openSetForm;
}
