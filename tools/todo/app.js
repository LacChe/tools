// To-do: reads and writes Supabase and draws the page. The rules are in rules.js.
import { sb, requireAuth } from "../../auth.js";
import { twoTap } from "../../shared/two-tap.js";
import { t, getLang, applyStatic } from "./i18n.js?v=1";
import { taskView, parseTasks, newTask, listTasks, needsConfirm, editedTitle, moveId } from "./rules.js?v=1";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const check = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

let tasks = [];
let templates = [];
let list = "short";
let editing = null; // the template being edited; {} for a new one
let busy = false; // true while a task is being dragged or edited: the list is not redrawn under the finger

async function load() {
  tasks = check(await sb.from("todo_tasks").select("id, list, title, done, position"));
  templates = check(await sb.from("todo_templates").select("id, name, tasks").order("name"));
  render();
}

// Every change: write, then read back what the server has.
async function write(action, errorBox = $("error")) {
  errorBox.textContent = "";
  try {
    check(await action());
    await load();
    return true;
  } catch (e) {
    errorBox.textContent = t("saveFail", { msg: e.message });
    render();
    return false;
  }
}
const update = (id, fields) => write(() => sb.from("todo_tasks").update(fields).eq("id", id));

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
  const row = el("li", { className: view.dimmed ? "done" : "" }, handle, bubble, title);
  row.dataset.id = task.id;
  bubble.addEventListener("click", () => update(task.id, { done: !task.done }));
  title.addEventListener("click", () => editTitle(task, title));
  handle.addEventListener("pointerdown", (e) => drag(e, row));
  if (view.deletable) {
    const del = el("button", { type: "button", className: "remove", textContent: "×", ariaLabel: t("delete") });
    del.addEventListener("click", () => write(() => sb.from("todo_tasks").delete().eq("id", task.id)));
    row.append(del);
  }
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
    else update(task.id, { title: next });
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
    if (order.join() !== before) write(() => sb.rpc("todo_reorder", { p_ids: order }));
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
    use.addEventListener("click", async () => {
      if (needsConfirm(tasks) && !confirm.tap()) return;
      if (await write(() => sb.rpc("todo_apply_template", { p_template_id: template.id }), $("templateError"))) closeTemplates();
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
  if (await write(action, $("templateError"))) closeEditor();
}

// The widget cannot read theme.css or this browser's language, so save both for it.
async function syncWidget() {
  const style = getComputedStyle(document.documentElement);
  const colors = Object.fromEntries(["bg", "surface", "text", "muted", "accent"]
    .map((name) => [name, style.getPropertyValue(`--${name}`).trim()]));
  const { data } = await sb.auth.getSession();
  await sb.from("todo_widget").upsert({ user_id: data.session.user.id, lang: getLang(), colors });
}

// Start -------------------------------------------------------------------------------------------
applyStatic();
await requireAuth();

const access = await sb.from("hub_app_access").select("app_id").eq("app_id", "todo");
if (access.error) $("status").textContent = t("loadFail", { msg: access.error.message });
else if (!access.data.length) $("status").textContent = t("noAccess");
else {
  try {
    await load();
    $("status").hidden = true;
    $("app").hidden = false;
    syncWidget();
  } catch (e) {
    $("status").textContent = t("loadFail", { msg: e.message });
  }
}

for (const name of ["short", "long"]) $(`tab_${name}`).addEventListener("click", () => { list = name; render(); });
$("addForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("addText").value;
  const task = newTask(list, text);
  if (!task) return;
  $("addText").value = "";
  if (!(await write(() => sb.from("todo_tasks").insert(task)))) $("addText").value = text;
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
// Picks up changes made in the widget.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && !$("app").hidden) load().catch(() => {});
});
