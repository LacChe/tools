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

// A sideways swipe moves toward that list: Short-term is on the left, Long-term on the right.
export function swipeList(list, dx, dy) {
  if (Math.abs(dx) < 50 || Math.abs(dx) < 2 * Math.abs(dy)) return list;
  return dx < 0 ? "long" : "short";
}

// The colours to send to the home screen widget, which keeps the default look: under a chosen theme the page's colours
// are the theme's, so the last ones sent stay (none yet: null, send nothing).
export const widgetColors = (theme, onPage, lastSent) => (theme ? lastSent ?? null : onPage);

// The position a task takes when dropped at index `to` of its list: between its new neighbours. rows are the list's
// tasks in order (client_id and position); only the moved task is saved.
export function positionFor(rows, id, to) {
  const others = rows.filter((x) => (x.client_id ?? x.id) !== id);
  const before = others[to - 1]?.position, after = others[to]?.position;
  if (before === undefined && after === undefined) return 1;
  if (before === undefined) return after - 1;
  if (after === undefined) return before + 1;
  return (before + after) / 2;
}
