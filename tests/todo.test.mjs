// Examples T1-T11, confirmed by the owner. T3, T4 and T5 are database behaviour (db/todo.sql) and are not unit tested.
import test from "node:test";
import assert from "node:assert/strict";
import { taskView, parseTasks, newTask, listTasks, needsConfirm, editedTitle, moveId } from "../tools/todo/rules.js";

const task = (id, over = {}) => ({ id, list: "short", title: `t${id}`, done: false, position: id, ...over });

test("T1 a completed task is filled, dimmed, struck through and can be deleted", () => {
  assert.deepEqual(taskView(task(1, { done: true })), { filled: true, dimmed: true, struck: true, deletable: true });
});
test("T2 an open task has none of that", () => {
  assert.deepEqual(taskView(task(1)), { filled: false, dimmed: false, struck: false, deletable: false });
});
test("T6 blank lines are dropped and spaces trimmed", () => {
  assert.deepEqual(parseTasks("  milk \n\n\t\n eggs  \r\n"), ["milk", "eggs"]);
});
test("T7 a task added while Long-term shows goes to Long-term", () => {
  assert.deepEqual(newTask("long", "  call home "), { list: "long", title: "call home" });
  assert.equal(newTask("long", "   "), null);
});
test("T8 dragging C to the top gives C, A, B", () => {
  assert.deepEqual(moveId([1, 2, 3], 3, 0), [3, 1, 2]);
  const rows = [task(1, { position: 2 }), task(2, { position: 3 }), task(3, { position: 1 }), task(4, { list: "long" })];
  assert.deepEqual(listTasks(rows, "short").map((r) => r.id), [3, 1, 2]);
});
test("T9 a template asks first only when unfinished tasks would be lost", () => {
  assert.equal(needsConfirm([task(1)]), true);
  assert.equal(needsConfirm([task(1, { done: true })]), false);
  assert.equal(needsConfirm([task(1, { list: "long" })]), false);
});
test("T10 edited text replaces the old text", () => {
  assert.equal(editedTitle("old", " new "), "new");
});
test("T11 clearing the text keeps the old text", () => {
  assert.equal(editedTitle("old", "   "), "old");
});
