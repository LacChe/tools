// Cycle page: checks access, loads this device's keys and the entries, then wires the spiral, the day panel and
// the Log / Details switch. Drawing is in spiral.js and details.js, the form in editor.js, the figures in rules.js.
import { sb, requireAuth, signOut } from "../../auth.js";
import { loadKeys } from "../../shared/cycle-keys.js";
import { t, getLang, applyStatic } from "./i18n.js?v=7";
import { createStore, fetchRows, applyChanges } from "./store.js?v=3";
import { openData } from "../../shared/data.js?v=6";
import { createEditor } from "./editor.js?v=9";
import { renderDetails } from "./details.js?v=8";
import { renderSpiral } from "./spiral.js?v=8";
import { addDays, parseISO, today } from "../../shared/dates.js";

applyStatic();
const session = await requireAuth();
const { hasAccess, save, live, outbox } = openData(session);
const status = document.getElementById("status");
const $ = (id) => document.getElementById(id);

// The keys and the entries are on this device, so the page works with no network.
const keys = await loadKeys(session.user.id).catch(() => null);
const store = keys && createStore(keys, { save, label: (day) => `${t("title")} · ${day}`, conflict: t("changedElsewhere") });
let painted; // set once entries are on their way to the screen
let redraw = () => {};
const view = store && live({
  name: () => "cycle.data.rows", load: () => fetchRows(sb), apply: applyChanges,
  draw: (rows) => {
    painted = store.show(rows).then((unreadable) => {
      $("readError").textContent = unreadable ? t("unreadable", { n: unreadable }) : "";
      $("readError").hidden = !unreadable;
      redraw();
    });
  },
});

async function start() {
  if (!await hasAccess("cycle")) return void (status.textContent = t("noAccess"));
  // No keys on this device: sign out here, so that signing in again unlocks them. Offline there is no signing back in.
  if (!keys) return navigator.onLine ? signOut() : void (status.textContent = t("needOnline"));
  const loading = view.refresh().then(() => null, (e) => e);
  const failed = painted ? null : await loading;
  if (failed) throw failed;
  await painted;

  let shownDay = today();
  let editor;
  const draw = () => {
    shownDay = today();
    renderSpiral($("spiral"), store.entries, shownDay, openDay);
  };
  editor = createEditor(store, draw);

  // Day panel: the same form with the date fixed, and arrows to the days either side.
  const form = $("entryForm");
  let before = null; // the date the top form showed; null while the panel is closed
  const showDay = (day) => {
    $("dayTitle").textContent = parseISO(day).toLocaleDateString(getLang() === "zh" ? "zh-CN" : "en-US",
      { month: "short", day: "numeric", weekday: "short" });
    $("dayNext").disabled = day >= today();
    editor.open(day);
  };
  function openDay(day) {
    if (editor.isBusy()) return;
    before = editor.date();
    $("daySlot").append(form);
    form.classList.add("in-panel");
    $("dayOverlay").classList.add("open");
    showDay(day);
  }
  const closeDay = () => {
    if (before === null || editor.isBusy()) return;
    $("formSlot").append(form);
    form.classList.remove("in-panel");
    $("dayOverlay").classList.remove("open");
    editor.open(before);
    before = null;
  };
  const move = (by) => { if (!editor.isBusy()) showDay(addDays(editor.date(), by)); };
  $("dayPrev").addEventListener("click", () => move(-1));
  $("dayNext").addEventListener("click", () => move(1));
  $("dayClose").addEventListener("click", closeDay);
  $("dayOverlay").addEventListener("click", (e) => { if (e.target === $("dayOverlay")) closeDay(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDay(); });

  // The app can stay open past midnight: keep today at the top.
  const checkDay = () => {
    if (today() === shownDay) return;
    editor.newDay(shownDay);
    draw();
  };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkDay(); });
  setInterval(checkDay, 60000);

  draw();
  redraw = () => { draw(); editor.refresh(); };

  // A change the server refused: fetch the day as it is there now.
  let refused = outbox.failed().length;
  document.addEventListener("outbox:change", () => {
    const now = outbox.failed().length;
    if (now > refused) view.refresh().catch(() => {});
    refused = now;
  });

  // Log / Details switch. Details are worked out again each time they are opened.
  const showView = (details) => {
    document.getElementById("logView").hidden = details;
    document.getElementById("detailsView").hidden = !details;
    document.getElementById("tabLog").setAttribute("aria-pressed", String(!details));
    document.getElementById("tabDetails").setAttribute("aria-pressed", String(details));
    if (details) renderDetails(document.getElementById("detailsView"), store.entries, today());
  };
  document.getElementById("tabLog").addEventListener("click", () => showView(false));
  document.getElementById("tabDetails").addEventListener("click", () => showView(true));
  status.remove();
  $("app").hidden = false;
}

start().catch((e) => { status.textContent = t("loadFail", { msg: e.message }); });
