// To-do rules: values in, values out. No page or database code.

export const taskView = ({ done }) => ({ filled: done, dimmed: done, struck: done, deletable: done });

// Template text, one task per line.
export const parseTasks = (text) => text.split("\n").map((s) => s.trim()).filter(Boolean);

export const newTask = (list, text) => (text.trim() ? { list, title: text.trim() } : null);

export const listTasks = (tasks, list) =>
  tasks.filter((t) => t.list === list).sort((a, b) => a.position - b.position || a.id - b.id);

// Choosing a template throws away the short-term list.
export const needsConfirm = (tasks) => tasks.some((t) => t.list === "short" && !t.done);

export const editedTitle = (old, text) => text.trim() || old;

export function moveId(ids, id, to) {
  const next = ids.filter((x) => x !== id);
  next.splice(to, 0, id);
  return next;
}
