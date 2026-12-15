// To-do: reads and writes Supabase and draws the page. The rules are in rules.js.
import { sb, requireAuth } from "../../auth.js";
import { openData, rows as check } from "../../shared/data.js?v=1";
import { twoTap } from "../../shared/two-tap.js";
import { t, getLang, applyStatic } from "./i18n.js?v=1";
import { taskView, parseTasks, newTask, listTasks, needsConfirm, editedTitle, moveId, swipeList } from "./rules.js?v=2";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

let tasks = [];
let templates = [];
let list = "short";
let editing = null; // the template being edited; {} for a new one
let busy = false; // true while a task is being dragged or edited: the list is not redrawn under the finger

// Changes show at once; they are saved one at a time, in order, in the background.
let queue = Promise.resolve();
let pending = 0;
let changes = 0;
let tempId = 0; // tasks the server has not numbered yet have ids below 0

// The tasks and templates are kept on this device too, so they show before the server answers.
const COPY = "todo.data";
let drawn = false;
async function fetchData() {
  const [a, b] = await Promise.all([
    sb.from("todo_tasks").select("id, list, title, done, position").order("id"),
    sb.from("todo_templates").select("id, name, tasks").order("name"),
  ]);
  return { tasks: check(a), templates: check(b) };
}
async function load() {
  const at = changes;
  await cache.cached(COPY, fetchData, (data) => {
    if (pending || at !== changes) return; // older than what is on screen
    ({ tasks, templates } = data);
    drawn = true;
    render();
  });
}

// Shows the change now, then saves it. If saving fails, the page goes back to what the server has.
function change(apply, save) {
  $("error").textContent = "";
  apply();
  render();
  cache.drop(COPY); // the next load after the save stores a new one
  pending++;
  changes++;
  queue = queue.then(async () => {
    let failed = null;
    try { await save(); } catch (e) { failed = e; }
    pending--;
    if (failed) $("error").textContent = t("saveFail", { msg: failed.message });
    if (!pending) await load().catch(() => {});
  });
}
const update = (task, fields) => change(
  () => Object.assign(tasks.find((x) => x.id === task.id) ?? task, fields),
  async () => check(await sb.from("todo_tasks").update(fields).eq("id", task.id)));
const remove = (task) => change(
  () => { tasks = tasks.filter((x) => x.id !== task.id); },
  async () => check(await sb.from("todo_tasks").delete().eq("id", task.id)));
function add(fields) {
  const task = { ...fields, id: --tempId, done: false, position: Date.now() / 1000 };
  change(() => tasks.push(task), async () => {
    task.id = check(await sb.from("todo_tasks").insert(fields).select("id").single()).id;
  });
}
function reorder(rows) {
  change(
    () => rows.forEach((task, i) => { task.position = i + 1; }),
    async () => check(await sb.rpc("todo_reorder", { p_ids: rows.map((task) => task.id) })));
}
function applyTemplate(template) {
  const added = template.tasks.map((title, i) => ({ id: --tempId, list: "short", title, done: false, position: i + 1 }));
  change(
    () => { tasks = [...tasks.filter((x) => x.list !== "short"), ...added]; },
    async () => {
      check(await sb.rpc("todo_apply_template", { p_template_id: template.id }));
      // Number the new tasks before anything queued behind this touches them.
      const rows = check(await sb.from("todo_tasks").select("id").eq("list", "short").order("position"));
      rows.forEach((row, i) => { if (added[i]) added[i].id = row.id; });
    });
}

// Template editing waits for the server, so a failure leaves the typed text in the form.
async function write(action) {
  $("templateError").textContent = "";
  try {
    check(await action());
    cache.drop(COPY);
    await load();
    return true;
  } catch (e) {
    $("templateError").textContent = t("saveFail", { msg: e.message });
    return false;
  }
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
  row.dataset.id = task.id;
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
  const ids = () => [...box.children].map((li) => Number(li.dataset.id));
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
    const id = Number(row.dataset.id);
    const order = moveId(ids(), id, ids().indexOf(id));
    if (order.join() !== before) reorder(order.map((x) => tasks.find((task) => task.id === x)));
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
  $("templates").replaceChildren(...templates.map((template) => {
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
  $("templateError").textContent = "";
  $("tName").value = template.name ?? "";
  $("tTasks").value = (template.tasks ?? []).join("\n");
  $("deleteTemplate").hidden = !template.id;
  renderTemplates();
}

function closeEditor() { editing = null; renderTemplates(); }
function closeTemplates() { closeEditor(); $("templatesOverlay").classList.remove("open"); }

async function saveEditor(action) {
  if (await write(action)) closeEditor();
}

// The widget cannot read theme.css or this browser's language, so save both for it, when they have changed.
const SENT = "todo.widgetSent";
async function syncWidget() {
  const style = getComputedStyle(document.documentElement);
  const colors = Object.fromEntries(["bg", "surface", "text", "muted", "accent", "accent-2"]
    .map((name) => [name, style.getPropertyValue(`--${name}`).trim()]));
  const { data } = await sb.auth.getSession();
  const row = { user_id: data.session.user.id, lang: getLang(), colors };
  if (localStorage.getItem(SENT) === JSON.stringify(row)) return;
  const { error } = await sb.from("todo_widget").upsert(row);
  if (!error) localStorage.setItem(SENT, JSON.stringify(row));
}

// Start -------------------------------------------------------------------------------------------
applyStatic();
const { cache, hasAccess } = openData(await requireAuth());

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
  $("templateError").textContent = "";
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
  const { id } = editing;
  saveEditor(() => (id ? sb.from("todo_templates").update(fields).eq("id", id) : sb.from("todo_templates").insert(fields)));
});
$("deleteTemplate").addEventListener("click", () => {
  if (!deleteConfirm.tap()) return;
  const { id } = editing;
  saveEditor(() => sb.from("todo_templates").delete().eq("id", id));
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
