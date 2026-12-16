// Exercise page: loads the shared setup (categories, exercises, routines) into state.js, then loads each tab's
// module. Also handles the tabs, closing overlays, and Settings (units, display name).
import { sb, requireAuth } from "../../auth.js";
import { openData } from "../../shared/data.js?v=5";
import { overlay } from "../../shared/outbox.js?v=1";
import { t, applyStatic } from "./i18n.js";
import { state } from "./state.js";
import { units, saveUnits } from "./common.js";

applyStatic();
const session = await requireAuth();
const { cache, outbox, hasAccess, save, live } = openData(session);
const $ = (id) => document.getElementById(id);
const status = $("status");

const fail = (msg) => {
  status.textContent = t("loadFail", { msg });
  const retry = document.createElement("button"); // an expired sign-in or a dropped connection usually clears on reload
  retry.type = "button";
  retry.className = "neutral-btn";
  retry.textContent = t("retry");
  retry.addEventListener("click", () => location.reload());
  status.append(" ", retry);
  throw new Error("load failed");
};

// Shared state: the view modules import it from state.js. It is kept on this device too, so it shows before the server answers.
const SETUP = "exercise.data.setup";
const fetchSetup = async () => {
  const [cat, prof, cata, rout] = await Promise.all([
    sb.from("exercise_categories").select("*").order("sort_order"),
    sb.from("hub_profiles").select("display_name").eq("user_id", session.user.id).maybeSingle(),
    sb.from("exercise_catalog").select("*, creator:hub_profiles!created_by(display_name)").order("id"),
    sb.from("exercise_routines").select("*, creator:hub_profiles!created_by(display_name)").order("id"),
  ]);
  for (const r of [cat, cata, rout]) if (r.error) throw new Error(r.error.message);
  // A missing profile row is tolerated.
  return { categories: cat.data, profile: prof.error ? null : prof.data, catalog: cata.data, routines: rout.data };
};
const redraw = () => {
  document.dispatchEvent(new Event("exercise:catalog"));
  document.dispatchEvent(new Event("exercise:routines"));
};
state.userId = session.user.id;
Object.assign(state, { save, live });
let drawn = false, started = false;
const loading = cache.cached(SETUP, fetchSetup, (data) => {
  Object.assign(state, data);
  // A display name still waiting to be sent wins over the server's.
  if (state.profile) state.profile = overlay([{ ...state.profile, user_id: state.userId }], outbox.pending(), "hub_profiles")[0];
  drawn = true;
  if (started) redraw(); // the views were built from the device copy
}).then(() => null, (e) => e);
try {
  if (!await hasAccess("exercise")) {
    status.textContent = t("noAccess");
    throw new Error("no access");
  }
} catch (e) {
  if (e.message === "no access") throw e;
  fail(e.message);
}
const failed = drawn ? null : await loading;
if (failed) fail(failed.message);

status.remove();
$("app").hidden = false;

started = true;
await import("./library.js"); // these register their listeners; they need state to be filled first
await import("./routines.js");
await import("./log.js?v=8");
await import("./history.js?v=5");
await import("./progress.js");

// A change to the shared lists (made here, after the server saved it) is kept on the device too.
for (const event of ["exercise:catalog", "exercise:routines"]) {
  document.addEventListener(event, () => cache.put(SETUP, {
    categories: state.categories, profile: state.profile, catalog: state.catalog, routines: state.routines,
  }));
}

// Tabs: all views live in this page; the current one is kept in the URL hash.
const VIEWS = ["log", "history", "progress", "library"];
const showView = (view) => {
  for (const b of document.querySelectorAll(".view-toggle button")) b.setAttribute("aria-pressed", String(b.dataset.view === view));
  for (const s of document.querySelectorAll("[data-view-section]")) s.hidden = s.dataset.viewSection !== view;
  const same = location.hash.slice(1).split("?")[0] === view; // keep "#log?date=..." when already on that view
  try { history.replaceState(null, "", same ? location.hash : `#${view}`); } catch { /* ignore */ }
  document.dispatchEvent(new CustomEvent("exercise:view", { detail: { view } }));
};
const viewFromHash = () => {
  const v = location.hash.slice(1).split("?")[0];
  return VIEWS.includes(v) ? v : "log";
};
for (const b of document.querySelectorAll(".view-toggle button")) b.addEventListener("click", () => showView(b.dataset.view));
window.addEventListener("hashchange", () => showView(viewFromHash()));
showView(viewFromHash());

// Overlays: Escape and the backdrop close only the top-most one, so a picker over a form leaves the form open.
const closeOverlay = (o) => o.classList.remove("open");
document.querySelectorAll(".overlay").forEach((o) => {
  o.addEventListener("click", (e) => { if (e.target === o) closeOverlay(o); });
  o.querySelector("[data-close]").addEventListener("click", () => closeOverlay(o));
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") document.querySelectorAll(".overlay.open").item(document.querySelectorAll(".overlay.open").length - 1)?.classList.remove("open");
});

// Settings (the language is chosen in the hub; units and display name live here)
$("openSettings").addEventListener("click", () => {
  $("sWeight").value = units.weight;
  $("sDist").value = units.distance;
  $("sName").value = state.profile?.display_name ?? "";
  $("sError").textContent = "";
  $("settingsOverlay").classList.add("open");
});

// Units are a per-device display choice: data stays in kg and meters. Other panels close so no form shows stale units.
const onUnits = () => {
  units.weight = $("sWeight").value;
  units.distance = $("sDist").value;
  saveUnits();
  document.querySelectorAll(".overlay.open").forEach((o) => { if (o.id !== "settingsOverlay") closeOverlay(o); });
  document.dispatchEvent(new Event("exercise:units"));
};
$("sWeight").addEventListener("change", onUnits);
$("sDist").addEventListener("change", onUnits);

// Display name: shown as "created by" on shared exercises and routines.
$("sName").addEventListener("change", () => {
  const name = $("sName").value.trim();
  $("sError").textContent = "";
  if (!name || name.length > 40) {
    $("sName").value = state.profile?.display_name ?? "";
    $("sError").textContent = t("badName");
    return;
  }
  if (!state.profile) { $("sError").textContent = t("profileMissing"); return; }
  if (name === state.profile.display_name) return;
  save({ app: "exercise", label: name, op: "update", table: "hub_profiles", values: { display_name: name }, match: { user_id: state.userId } });
  state.profile = { ...state.profile, display_name: name };
  for (const row of [...state.catalog, ...state.routines]) if (row.created_by === state.userId) row.creator = { display_name: name };
  document.dispatchEvent(new Event("exercise:catalog"));
  document.dispatchEvent(new Event("exercise:routines"));
});
