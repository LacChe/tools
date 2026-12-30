// To-do: reads and writes Supabase and draws the page. The rules are in rules.js.
import { sb, requireAuth } from "../../auth.js";
import { openData } from "../../shared/data.js?v=8";
import { overlay } from "../../shared/outbox.js?v=1";
import { twoTap } from "../../shared/two-tap.js";
import { t, getLang, applyStatic } from "./i18n.js?v=2";
import { taskView, parseTasks, newTask, listTasks, needsConfirm, editedTitle, positionFor, swipeList, widgetColors } from "./rules.js?v=4";
import { el } from "../../shared/dom.js";
import { check } from "../../shared/db.js";

const $ = (id) => document.getElementById(id);

let tasks = [];
let templates = [];
let list = "short";
let editing = null; // the template being edited; {} for a new one
let busy = false; // true while a task is being dragged or edited: the list is not redrawn under the finger
let drawn = false;

// Rows are told apart by client_id, made here for new ones, so a change can follow a create that is still waiting.
async function fetchData() {
  const [a, b] = await Promise.all([
    sb.from("todo_tasks").select("client_id, list, title, done, position").order("id"),
    sb.from("todo_templates").select("client_id, name, tasks"),
  ]);
  return { tasks: check(a), templates: check(b) };
}

// The server's data with the unsent changes made (shared/data.js).
function withChanges(data, changes) {
  let { tasks, templates } = data;
  for (const c of changes) {
    if (c.app !== "todo") continue;
    if (c.fn === "todo_apply_template_once") {
      const added = c.args.p_task_ids.map((client_id, i) => ({ client_id, list: "short", title: c.titles[i], done: false, position: i + 1 }));
      tasks = [...tasks.filter((x) => x.list !== "short"), ...added];
    } else {
      tasks = overlay(tasks, [c], "todo_tasks");
      templates = overlay(templates, [c], "todo_templates");
    }
  }
  return { tasks, templates };
}

let view; // set at start
const load = () => view.refresh();
const change = (fields) => save({ app: "todo", ...fields });

const update = (task, values) => change({
  op: "update", table: "todo_tasks", values, match: { client_id: task.client_id }, needs: [task.client_id],
  label: `${t("title")} · ${values.title ?? task.title}`,
});
const remove = (task) => change({
  op: "delete", table: "todo_tasks", match: { client_id: task.client_id }, needs: [task.client_id],
  label: `${t("title")} · ${t("delete")} · ${task.title}`,
});
function add(fields) {
  const client_id = crypto.randomUUID();
  change({
    op: "insert", table: "todo_tasks", values: { client_id, ...fields, done: false, position: Date.now() / 1000 },
    makes: client_id, label: `${t("title")} · ${fields.title}`,
  });
}
// Only the moved task is saved, with a position between its new neighbours.
const reorder = (task, to) => update(task, { position: positionFor(listTasks(tasks, task.list), task.client_id, to) });
function applyTemplate(template) {
  const ids = template.tasks.map(() => crypto.randomUUID());
  change({
    op: "rpc", fn: "todo_apply_template_once", args: { p_template: template.client_id, p_task_ids: ids },
    titles: template.tasks, needs: [template.client_id], makes: ids, label: `${t("title")} · ${template.name}`,
  });
}

function render() {
  if (busy) return;
  for (const name of ["short", "long"]) $(`tab_${name}`).setAttribute("aria-pressed", String(name === list));
  $("openTemplates").hidden = list !== "short";
  const rows = listTasks(tasks, list);
  $("tasks").replaceChildren(...rows.map(taskRow));
  $("empty").hidden = rows.length > 0;
}

function taskRow(task) {
  const view = taskView(task);
  const handle = el("span", { className: "handle", textContent: "≡", title: t("drag") });
  const bubble = el("button", { type: "button", className: "bubble", ariaLabel: t("toggle"), ariaPressed: String(view.filled) });
  const title = el("button", { type: "button", className: "title", textContent: task.title });
  const row = el("li", { className: view.dimmed ? "done" : "" }, bubble, title);
  row.dataset.id = task.client_id;
  bubble.addEventListener("click", () => update(task, { done: !task.done }));
  title.addEventListener("click", () => editTitle(task, title));
  handle.addEventListener("pointerdown", (e) => drag(e, row));
  if (view.deletable) {
    const del = el("button", { type: "button", className: "remove", textContent: "×", ariaLabel: t("delete") });
    del.addEventListener("click", () => remove(task));
    row.append(del);
  }
  row.append(handle);
  return row;
}

function editTitle(task, button) {
  const input = el("input", { type: "text", className: "title", value: task.title, maxLength: 500 });
  let open = true;
  const finish = (keep) => {
    if (!open) return;
    open = false;
    busy = false;
    const next = keep ? editedTitle(task.title, input.value) : task.title;
    if (next === task.title) render();
    else update(task, { title: next });
  };
  input.addEventListener("blur", () => finish(true));
  input.addEventListener("keydown", (e) => {
    if (e.isComposing) return; // Enter while choosing Chinese characters belongs to the keyboard
    if (e.key === "Enter") finish(true);
    if (e.key === "Escape") finish(false);
  });
  busy = true;
  button.replaceWith(input);
  input.focus();
}

// Drag by the handle: the row follows the finger among its neighbours, and the order is saved on release.
function drag(start, row) {
  start.preventDefault();
  busy = true;
  row.classList.add("dragging");
  const box = $("tasks");
  const ids = () => [...box.children].map((li) => li.dataset.id);
  const before = ids().join();
  const move = (e) => {
    const others = [...box.children].filter((li) => li !== row);
    const next = others.find((li) => { const r = li.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
    if ((next ?? null) !== row.nextElementSibling) box.insertBefore(row, next ?? null);
  };
  const end = () => {
    removeEventListener("pointermove", move);
    removeEventListener("pointerup", end);
    removeEventListener("pointercancel", end);
    row.classList.remove("dragging");
    busy = false;
    const id = row.dataset.id;
    if (ids().join() !== before) reorder(tasks.find((x) => x.client_id === id), ids().indexOf(id));
    else render();
  };
  addEventListener("pointermove", move);
  addEventListener("pointerup", end);
  addEventListener("pointercancel", end);
}

// Templates ---------------------------------------------------------------------------------------
function renderTemplates() {
  $("templateList").hidden = editing !== null;
  $("templateForm").hidden = editing === null;
  $("templates").replaceChildren(...[...templates].sort((a, b) => a.name.localeCompare(b.name)).map((template) => {
    const use = el("button", { type: "button", textContent: t("use") });
    const confirm = twoTap({ onArm: () => { use.textContent = t("useArm"); }, onDisarm: () => { use.textContent = t("use"); } });
    use.addEventListener("click", () => {
      if (needsConfirm(tasks) && !confirm.tap()) return;
      applyTemplate(template);
      closeTemplates();
    });
    const edit = el("button", { type: "button", textContent: t("edit") });
    edit.addEventListener("click", () => openEditor(template));
    return el("li", {}, el("span", { textContent: template.name }), edit, use);
  }));
}

const deleteConfirm = twoTap({
  onArm: () => { $("deleteTemplate").textContent = t("deleteArm"); },
  onDisarm: () => { $("deleteTemplate").textContent = t("delete"); },
});

function openEditor(template) {
  editing = template;
  deleteConfirm.reset();
  $("tName").value = template.name ?? "";
  $("tTasks").value = (template.tasks ?? []).join("\n");
  $("deleteTemplate").hidden = !template.client_id;
  renderTemplates();
}

function closeEditor() { editing = null; renderTemplates(); }
function closeTemplates() { closeEditor(); $("templatesOverlay").classList.remove("open"); }

// The widget cannot read the theme files or this browser's language, so save both for it, when they have changed.
const SENT = "todo.widgetSent";
async function syncWidget() {
  const style = getComputedStyle(document.documentElement);
  const onPage = Object.fromEntries(["bg", "surface", "text", "muted", "faint", "ring", "accent", "accent-2"]
    .map((name) => [name, style.getPropertyValue(`--${name}`).trim()]));
  let last = null;
  try { last = JSON.parse(localStorage.getItem(SENT))?.colors ?? null; } catch { /* nothing usable saved */ }
  const colors = widgetColors(document.documentElement.dataset.theme, onPage, last);
  if (!colors) return;
  const { data } = await sb.auth.getSession();
  const row = { user_id: data.session.user.id, lang: getLang(), colors };
  if (localStorage.getItem(SENT) === JSON.stringify(row)) return;
  const { error } = await sb.from("todo_widget").upsert(row);
  if (!error) localStorage.setItem(SENT, JSON.stringify(row));
}

// Start -------------------------------------------------------------------------------------------
applyStatic();
const { hasAccess, save, live } = openData(await requireAuth());
view = live({
  name: () => "todo.data", load: fetchData, apply: withChanges, empty: () => ({ tasks: [], templates: [] }),
  draw: (data) => {
    ({ tasks, templates } = data);
    drawn = true;
    render();
    if ($("templatesOverlay").classList.contains("open")) renderTemplates();
  },
});

// Data loads alongside the access check: row-level security protects it either way. With a copy on this device the
// page shows without waiting for either.
const loading = load().then(() => null, (e) => e);
try {
  if (!await hasAccess("todo")) $("status").textContent = t("noAccess");
  else {
    const failed = drawn ? null : await loading;
    if (failed) $("status").textContent = t("loadFail", { msg: failed.message });
    else {
      $("status").hidden = true;
      $("app").hidden = false;
      syncWidget().catch(() => {});
    }
  }
} catch (e) {
  $("status").textContent = t("loadFail", { msg: e.message });
}

for (const name of ["short", "long"]) $(`tab_${name}`).addEventListener("click", () => { list = name; render(); });
// The box above the keyboard: one task, then it closes.
const closeAdd = () => { $("addOverlay").classList.remove("open"); $("addText").blur(); };
$("openAdd").addEventListener("click", () => {
  $("addText").value = "";
  $("addOverlay").classList.add("open");
  $("addText").focus();
});
$("addOverlay").addEventListener("click", (e) => { if (e.target === e.currentTarget) closeAdd(); });
$("addForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const task = newTask(list, $("addText").value);
  if (!task) return;
  closeAdd();
  add(task);
});
function openTemplates() {
  closeEditor();
  $("templatesOverlay").classList.add("open");
}
$("openTemplates").addEventListener("click", openTemplates);
// The widget's "Create or edit templates" link ends in #templates.
if (location.hash === "#templates" && !$("app").hidden) openTemplates();
$("closeTemplates").addEventListener("click", closeTemplates);
$("templatesOverlay").addEventListener("click", (e) => { if (e.target === e.currentTarget) closeTemplates(); });
$("newTemplate").addEventListener("click", () => openEditor({}));
$("cancelTemplate").addEventListener("click", closeEditor);
$("templateForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const fields = { name: $("tName").value.trim(), tasks: parseTasks($("tTasks").value) };
  if (!fields.name) return;
  const { client_id } = editing;
  const label = `${t("templates")} · ${fields.name}`;
  if (client_id) change({ op: "update", table: "todo_templates", values: fields, match: { client_id }, needs: [client_id], label });
  else {
    const id = crypto.randomUUID();
    change({ op: "insert", table: "todo_templates", values: { client_id: id, ...fields }, makes: id, label });
  }
  closeEditor();
});
$("deleteTemplate").addEventListener("click", () => {
  if (!deleteConfirm.tap()) return;
  const { client_id, name } = editing;
  change({ op: "delete", table: "todo_templates", match: { client_id }, needs: [client_id], label: `${t("templates")} · ${t("delete")} · ${name}` });
  closeEditor();
});
// Swipe sideways to change list. A drag by the handle is not a swipe.
let swipeStart = null;
$("app").addEventListener("touchstart", (e) => {
  const one = e.touches.length === 1 && !e.target.closest(".handle, input");
  swipeStart = one ? e.touches[0] : null;
}, { passive: true });
$("app").addEventListener("touchend", (e) => {
  if (!swipeStart) return;
  const end = e.changedTouches[0];
  const next = swipeList(list, end.clientX - swipeStart.clientX, end.clientY - swipeStart.clientY);
  swipeStart = null;
  if (next !== list) { list = next; render(); }
});
// Picks up changes made in the widget.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && !$("app").hidden) load().catch(() => {});
});
