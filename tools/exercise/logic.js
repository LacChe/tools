// Exercise rules. Plain functions: values in, values out. No page or database code.
import { fmtWeight, fmtDistance, fmtDuration, parseDuration, fromDisplayWeight, fromDisplayDistance } from "./common.js";
import { parseNum } from "../../shared/numbers.js";

// A day's date can't be after today. Dates are "YYYY-MM-DD".
export const clampToToday = (date, today) => (date > today ? today : date);

// One compact value: "10", "10 @ 45 kg", "0:30", "50 m @ 50 kg".
export const compact = (s) => {
  let main = "";
  if (s.reps != null) main = String(s.reps);
  else if (s.duration_sec != null) main = fmtDuration(s.duration_sec);
  else if (s.distance_m != null) main = fmtDistance(s.distance_m);
  if (s.reps != null && s.duration_sec != null) main += ` · ${fmtDuration(s.duration_sec)}`;
  if (s.reps != null && s.distance_m != null) main += ` · ${fmtDistance(s.distance_m)}`;
  if (s.weight != null) main = main ? `${main} @ ${fmtWeight(s.weight)}` : fmtWeight(s.weight);
  return main || "–";
};

// Text for the side and warm-up tags comes in from the page's language strings.
export const setText = (s, words) => {
  const bits = [s.reps != null && s.weight != null ? `${s.reps} × ${fmtWeight(s.weight)}` : compact(s)];
  if (s.side) bits.push(words.side(s.side));
  if (s.is_warmup) bits.push(words.warmup);
  return bits.join(" · ");
};

// "3 × 10 @ 45 kg" for identical sets, otherwise the sets one after another.
export const summarize = (sets, words) => {
  const out = [];
  for (const s of sets) {
    const key = JSON.stringify([s.reps, s.weight, s.duration_sec, s.distance_m, s.side]);
    const last = out[out.length - 1];
    if (last && last.key === key) last.n += 1; else out.push({ key, n: 1, text: compact(s) + (s.side ? ` ${words.side(s.side)}` : "") });
  }
  return out.map((g) => (g.n > 1 ? `${g.n} × ${g.text}` : g.text)).join(", ");
};

// The set "Copy last set" copies: the exercise's last set today, else the last set of its previous session.
export const copySource = (todaysSets, exerciseId, previousSessionSets) =>
  todaysSets.filter((s) => s.exercise_id === exerciseId).at(-1) ?? previousSessionSets.at(-1) ?? null;

// Reads the values of a set form. `fields` is [{ metric, raw, shown, required }] for the metrics the exercise has.
// Returns { values } or { error: "needValue" | "badNumber", metric }. Weight and distance are given in the display units.
export const parseSet = (fields, { unilateral = false, side = "", warmup = false } = {}) => {
  const v = { reps: null, weight: null, duration_sec: null, distance_m: null };
  for (const { metric, raw: input, shown, required } of fields) {
    const raw = String(input).trim();
    if (!shown || raw === "") {
      if (required) return { error: "needValue", metric };
      continue;
    }
    if (metric === "reps") {
      if (!/^\d+$/.test(raw)) return { error: "badNumber", metric };
      if (Number(raw) === 0) return { error: "needValue", metric };
      v.reps = Number(raw);
    } else if (metric === "duration") {
      const s = parseDuration(raw);
      if (s == null) return { error: "badNumber", metric };
      if (s === 0) return { error: "needValue", metric };
      v.duration_sec = s;
    } else {
      const n = parseNum(raw);
      if (n == null || Number.isNaN(n)) return { error: "badNumber", metric };
      if (metric === "weight") v.weight = fromDisplayWeight(n); // 0 is allowed: done at body weight
      else if (n === 0) return { error: "needValue", metric };
      else v.distance_m = fromDisplayDistance(n);
    }
  }
  v.side = unilateral && side ? side : null;
  v.is_warmup = !!warmup;
  return { values: v };
};

// The sets that count towards a day's set count in History: warm-ups are only in the log.
export const workSets = (sets) => sets.filter((s) => !s.is_warmup);
