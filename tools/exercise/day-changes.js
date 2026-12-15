// A day's session with the unsent changes made. Values in, values out: no page or database code.
// row is what the server returns: the session with its exercise_sets, or null.
import { overlay } from "../../shared/outbox.js?v=1";

export function applyDay(row, date, changes) {
  let { exercise_sets: sets = [], ...session } = row ?? {};
  let exists = !!row;
  const blank = () => ({ entry_date: date, routine_id: null, bodyweight: null, notes: null });
  for (const c of changes) {
    if (c.app !== "exercise") continue;
    if (c.table === "exercise_sets") sets = overlay(sets, [c], "exercise_sets"); // told apart by client_id, not by date
    if (c.date !== date) continue;
    if (c.fn === "exercise_add_set_once") {
      const { p_client_id: client_id, p_entry_date, ...args } = c.args;
      if (sets.some((s) => s.client_id === client_id)) continue;
      if (!exists) [session, exists] = [blank(), true];
      const set = Object.fromEntries(Object.entries(args).map(([k, v]) => [k.slice(2), v])); // p_reps -> reps
      sets = [...sets, { client_id, ...set, position: Math.max(0, ...sets.map((s) => s.position)) + 1 }];
    } else if (c.fn === "exercise_drop_empty_session") {
      if (!sets.length && session.routine_id == null) exists = false;
    } else if (c.table === "exercise_sessions") {
      if (c.op === "upsert") [session, exists] = [{ ...(exists ? session : blank()), ...c.values }, true];
      else if (exists) session = { ...session, ...c.values };
    }
  }
  return exists ? { ...session, exercise_sets: [...sets].sort((a, b) => a.position - b.position) } : null;
}
