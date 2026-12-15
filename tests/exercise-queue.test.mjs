// Example Q10, confirmed by the owner.
import test from "node:test";
import assert from "node:assert/strict";
import { applyDay } from "../tools/exercise/day-changes.js";

const add = (client_id, date = "2026-12-15") => ({
  app: "exercise", date, op: "rpc", fn: "exercise_add_set_once",
  args: { p_client_id: client_id, p_entry_date: date, p_exercise_id: 7, p_reps: 8, p_weight: 60 },
});

test("Q10 a set saved offline is in the day's sets at once, so routine drafts count it", () => {
  const day = applyDay(null, "2026-12-15", [add("a"), add("b"), add("other day", "2026-12-14")]);
  assert.deepEqual(day.exercise_sets.map((s) => [s.client_id, s.exercise_id, s.reps, s.position]), [["a", 7, 8, 1], ["b", 7, 8, 2]]);
  assert.equal(applyDay(day, "2026-12-15", [add("a"), add("b")]).exercise_sets.length, 2);
});
