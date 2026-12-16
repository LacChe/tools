// Pure rules for History, Progress, Routines and Library. No page, no database: tests import this file directly.
import { addDays } from "../../shared/dates.js";
import { fmtWeight, fmtDuration, fmtDistance } from "./common.js";
import { workSets } from "./logic.js?v=2";

// History -----------------------------------------------------------------------------------
// A day is listed when it has sets or a note. A routine started but not yet ticked has neither.
export const isListed = (day) => day.sets.length > 0 || !!day.notes?.trim();

// "3 sets · 1350 kg · 1:30". Warm-ups are not counted. words = { oneSet, setCount: (n) => string }.
export const daySummary = (sets, words) => {
  const work = workSets(sets);
  const volume = work.reduce((a, s) => a + (s.reps != null && s.weight != null ? s.reps * s.weight : 0), 0);
  const time = work.reduce((a, s) => a + (s.duration_sec ?? 0), 0);
  const dist = work.reduce((a, s) => a + (s.distance_m ?? 0), 0);
  const parts = [work.length === 1 ? words.oneSet : words.setCount(work.length)];
  if (volume > 0) parts.push(fmtWeight(volume));
  if (time > 0) parts.push(fmtDuration(time));
  if (dist > 0) parts.push(fmtDistance(dist));
  return parts.join(" · ");
};

// Progress ----------------------------------------------------------------------------------
// col: the column of the exercise_progress rows; combine: how two exercises on the same day merge.
export const PROGRESS = {
  weight: { col: "top_weight", combine: Math.max },
  volume: { col: "volume", combine: (a, b) => a + b },
  duration: { col: "max_duration_sec", combine: Math.max },
  distance: { col: "total_distance_m", combine: (a, b) => a + b },
};

// rows: exercise_progress rows. primaryOf(exerciseId): that exercise's chart metric.
// One series per metric, so units are never mixed; exercises with the same metric merge per day.
export const buildSeries = (rows, primaryOf) => {
  const groups = new Map();
  for (const row of rows) {
    const metric = primaryOf(row.exercise_id);
    if (!PROGRESS[metric]) continue;
    const raw = row[PROGRESS[metric].col];
    if (raw == null) continue;
    const v = Number(raw);
    if (!groups.has(metric)) groups.set(metric, { ids: new Set(), days: new Map() });
    const g = groups.get(metric);
    g.ids.add(row.exercise_id);
    g.days.set(row.entry_date, g.days.has(row.entry_date) ? PROGRESS[metric].combine(g.days.get(row.entry_date), v) : v);
  }
  return [...groups].map(([metric, g]) => ({
    metric,
    ids: [...g.ids],
    points: [...g.days].map(([date, value]) => ({ date, value })).sort((a, b) => (a.date < b.date ? -1 : 1)),
  }));
};

// Latest value, best value, and change = latest minus the first value in the range.
export const trend = (points) => {
  const vals = points.map((p) => p.value);
  return { latest: vals.at(-1), best: Math.max(...vals), change: vals.at(-1) - vals[0] };
};

// The From date for a range button; 0 days means all time.
export const rangeFrom = (today, days) => (days ? addDays(today, -days) : "2000-01-01");

// Who may change what ---------------------------------------------------------------------
// Exercises and routines made by someone else open read-only (view and duplicate).
export const formMode = (row, userId) => (row.created_by === userId ? "edit" : "view");

// Lists -------------------------------------------------------------------------------------
const nameHit = (row, q) => !q || [row.name_en, row.name_zh].some((n) => n && n.toLowerCase().includes(q));
export const filterRoutines = (routines, { q = "", showArchived = false } = {}) =>
  routines.filter((r) => (showArchived || !r.archived) && nameHit(r, q.trim().toLowerCase()));
export const filterCatalog = (catalog, { q = "", cat = "", showArchived = false } = {}) =>
  catalog.filter((e) => (showArchived || !e.archived) && (!cat || e.category === cat) && nameHit(e, q.trim().toLowerCase()));

// Routines ----------------------------------------------------------------------------------
// items: [{ exercise_id, sets }] where sets may still be text from the form.
export const checkRoutine = ({ nameEn, nameZh, items }) => {
  const name_en = String(nameEn ?? "").trim() || null; // empty becomes NULL: the database rejects empty strings
  const name_zh = String(nameZh ?? "").trim() || null;
  if (!name_en && !name_zh) return { error: "needName" };
  if (!items.length) return { error: "needItem" };
  const out = [];
  for (const it of items) {
    const raw = String(it.sets).trim();
    if (!/^\d+$/.test(raw) || Number(raw) < 1 || Number(raw) > 50) return { error: "badSets" };
    out.push({ exercise_id: it.exercise_id, sets: Number(raw) });
  }
  return { values: { name_en, name_zh, items: out } };
};

// Library -----------------------------------------------------------------------------------
// required and optional are metric lists; primary is the chart metric and must be one of them.
export const checkExercise = ({ nameEn, nameZh, required, optional = [], primary }) => {
  if (!String(nameEn ?? "").trim() && !String(nameZh ?? "").trim()) return "needName";
  if (!required.length) return "needMetric";
  if (!required.includes(primary) && !optional.includes(primary)) return "badPrimary";
  return null;
};

// The other row that already uses this English or Chinese name (ignoring case), if any.
export const findNameClash = (rows, selfId, en, zh) => {
  const a = String(en ?? "").trim().toLowerCase();
  const b = String(zh ?? "").trim().toLowerCase();
  return rows.find((e) => e.id !== selfId && ((a && e.name_en?.toLowerCase() === a) || (b && e.name_zh?.toLowerCase() === b))) ?? null;
};

// Exercises that may be picked as the parent: one level of variants only, so a variant is never a parent.
export const parentChoices = (catalog, selfId, current) =>
  catalog.filter((e) => e.id !== selfId && e.parent_id == null && (!e.archived || e.id === current));

// An exercise that has variants cannot become a variant itself.
export const canBeVariant = (catalog, id) => !catalog.some((e) => e.parent_id === id);

// The catalog after deleting one exercise: its variants become ordinary exercises.
export const withoutExercise = (catalog, id) =>
  catalog.filter((e) => e.id !== id).map((e) => (e.parent_id === id ? { ...e, parent_id: null } : e));

// Routines that list this exercise. An exercise used by one cannot be deleted, archived routines included.
export const routinesUsing = (routines, exerciseId) => routines.filter((r) => r.items.some((i) => i.exercise_id === exerciseId));
