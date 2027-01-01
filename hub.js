// The hub: the apps you can open, and the settings (language, sign out) that apply to all of them.
import { sb, requireAuth, signOut } from "./auth.js";
import { openData } from "./shared/data.js?v=8";
import { LANGS, getLang, t, nameOf, applyStatic, setLang } from "./hub-i18n.js";
import { getState, enable, disable, sendTest } from "./push.js";
import { visibleTools } from "./hub-rules.js?v=1";
import { check } from "./shared/db.js";
import { resolveTheme, themeOptions, keepTheme, DEFAULT_THEME, THEME_KEY } from "./shared/theme-rules.js";

const { cache } = openData(await requireAuth());
applyStatic();
document.getElementById("app").hidden = false;

const $ = (id) => document.getElementById(id);
const tools = await (await fetch("tools.json")).json();
// Icons are fetched while the access list loads.
const icons = new Map(tools.map((tool) => [tool, fetch(tool.icon).then((r) => (r.ok ? r.text() : null), () => null)]));
const labels = new Map(); // tool -> its label element, so a language change can rename the tiles
async function tile(tool) {
  const li = document.createElement("li");
  const a = document.createElement("a");
  a.className = "tile";
  a.href = tool.path;
  const icon = document.createElement("span");
  icon.className = "icon";
  window.applyTheme(icon, tool.id); // the icon takes its own app's colors, not the hub's
  icon.setAttribute("aria-hidden", "true");
  const svg = await icons.get(tool);
  if (svg) icon.innerHTML = svg;
  else {
    const img = document.createElement("img");
    img.src = tool.icon; img.alt = "";
    icon.append(img);
  }
  const label = document.createElement("span");
  labels.set(tool, label);
  a.append(icon, label);
  li.append(a);
  return li;
}
const renderTiles = () => { for (const [tool, el] of labels) el.textContent = nameOf(tool); };
async function showTiles(rows) {
  const items = await Promise.all(visibleTools(tools, rows).map(tile));
  $("grid").replaceChildren(...items);
  renderTiles();
  // Lets a theme play an entry effect on the tiles. The class stays on purpose: the effect plays again each time the
  // hub is shown (opened, or returned to, when theme art is redrawn).
  if (items.length) $("grid").classList.add("entry-pulse");
}
// The tiles you had last time show at once. Not awaited: the settings below work meanwhile.
cache.cached("hub.apps", async () => check(await sb.from("hub_app_access").select("app_id").order("app_id")), showTiles)
  .catch(() => showTiles([]));

// Settings ---------------------------------------------------------------------------------------
for (const [code, name] of Object.entries(LANGS)) $("sLang").append(new Option(name, code));
$("sLang").value = getLang();
$("sLang").addEventListener("change", () => { setLang($("sLang").value); renderTiles(); renderThemes(); renderPush(); });
// Theme: one for the hub and every app (shared/theme.js). Its files are saved on this device before it is switched on.
// Nothing here is awaited at the top level, so the rest of the settings work even if the list cannot be read.
let themes = [], theme = DEFAULT_THEME;
const keep = (id) => keepTheme(id, themes.find((x) => x.id === id).files, { caches, root: new URL("./", location.href).href });
function renderThemes() {
  $("sTheme").replaceChildren(...themeOptions(themes, theme, navigator.onLine).map((o) => {
    const option = new Option(nameOf(o), o.id, false, o.id === theme);
    option.disabled = !o.enabled;
    return option;
  }));
}
$("sTheme").addEventListener("change", async () => {
  const id = $("sTheme").value;
  $("themeError").hidden = true;
  $("sTheme").disabled = true;
  try {
    await keep(id);
    localStorage.setItem(THEME_KEY, id);
    location.reload(); // themes load before the page draws
  } catch {
    $("themeError").textContent = t("themeFail");
    $("themeError").hidden = false;
    $("sTheme").disabled = false;
    renderThemes();
  }
});
addEventListener("online", renderThemes);
addEventListener("offline", renderThemes);
async function loadThemes() {
  themes = await (await fetch("themes/themes.json")).json();
  const saved = localStorage.getItem(THEME_KEY);
  theme = resolveTheme(saved, themes);
  if (saved && theme === DEFAULT_THEME) localStorage.removeItem(THEME_KEY); // the chosen one is gone
  renderThemes();
  if (theme !== DEFAULT_THEME && navigator.onLine) keep(theme).catch(() => {}); // picks up a theme's changed files
}
loadThemes().catch(() => {});

// Notifications (push.js). The section stays hidden until push is set up; the buttons only appear when they can work.
const PUSH_TEXT = {
  on: "pushStateOn", off: "pushStateOff", "needs-install": "pushNeedsInstall", unsupported: "pushUnsupported", denied: "pushDenied",
};
let pushState = "unconfigured";
async function renderPush() {
  pushState = await getState();
  const show = pushState !== "unconfigured";
  for (const el of document.querySelectorAll("[data-push]")) el.hidden = !show;
  $("pushStatus").textContent = show ? t(PUSH_TEXT[pushState]) : "";
  $("pushToggle").hidden = !(pushState === "on" || pushState === "off");
  $("pushToggle").textContent = t(pushState === "on" ? "pushDisable" : "pushEnable");
  $("pushTest").hidden = pushState !== "on";
}
// Runs a push action with the buttons locked, shows a failure in the section, then redraws it.
async function runPush(action) {
  const buttons = [$("pushToggle"), $("pushTest")];
  $("pushOk").textContent = "";
  $("pushError").textContent = "";
  buttons.forEach((b) => { b.disabled = true; });
  try { await action(); } catch (e) { $("pushError").textContent = t("pushFail", { msg: e.message }); }
  buttons.forEach((b) => { b.disabled = false; });
  await renderPush();
}
$("pushToggle").addEventListener("click", () => runPush(() => (pushState === "on" ? disable() : enable())));
$("pushTest").addEventListener("click", () => runPush(async () => {
  const { sent } = await sendTest(t("title"), t("pushTestBody"));
  $("pushOk").textContent = t(sent > 0 ? "pushTestSent" : "pushTestNone");
}));
renderPush();

$("openSettings").addEventListener("click", () => $("settingsOverlay").classList.add("open"));
$("signout").addEventListener("click", signOut);
for (const el of [$("settingsOverlay")]) {
  el.addEventListener("click", (e) => { if (e.target === el || e.target.closest("[data-close]")) el.classList.remove("open"); });
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("settingsOverlay").classList.remove("open"); });
