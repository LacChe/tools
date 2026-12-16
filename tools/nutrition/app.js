// Boot and wiring only: auth, access check, tabs. No data logic and no DOM beyond the shell.
import { sb, requireAuth } from "../../auth.js";
import { openData } from "../../shared/data.js?v=4";
import { t, applyStatic } from "./i18n.js?v=10";
import { createStore } from "./store.js?v=10";
import * as prefs from "./prefs.js?v=1";
import { mount as mountSettings } from "./settings.js?v=5";
import { mount as mountDay } from "./day.js?v=12";
import { mount as mountTrends } from "./trends.js?v=12";
import { today } from "../../shared/dates.js";

applyStatic();
const { outbox, hasAccess, save, live } = openData(await requireAuth());
const status = document.getElementById("status");

const store = createStore(sb, save, outbox.pending);
// Registered before the views, so what they reload after a send is read fresh.
document.addEventListener("outbox:sent", () => store.forget());
store.goals().catch(() => {}); // fetched beside the access check; the views report their own errors
let allowed = false;
try {
  allowed = await hasAccess("nutrition");
  if (!allowed) status.textContent = t("noAccess");
} catch (e) {
  status.textContent = t("loadFail", { msg: e.message });
}
if (allowed) {
  try {
    // Views get this context. changed() marks every view stale; a stale view is refreshed the next time it is shown.
    const views = {};
    const stale = new Set();
    const dayNav = document.getElementById("dayNav");
    const ctx = { store, live, t, prefs, today, dayNav, openDay: (date) => openDay(date), changed: () => { for (const v of Object.keys(views)) stale.add(v); } };
    views.day = mountDay(document.getElementById("dayView"), ctx);
    views.trends = mountTrends(document.getElementById("trendsView"), ctx);
    const settings = mountSettings(document.getElementById("settingsBody"), ctx);

    // Tabs: all views live in this page; the current one is kept in the URL hash.
    const VIEWS = ["day", "trends"];
    let current = "day";
    const viewFromHash = () => {
      const v = location.hash.slice(1).split("?")[0];
      return VIEWS.includes(v) ? v : "day";
    };
    // A view that is not built yet has nothing to show.
    const activate = (name) => (stale.delete(name) ? views[name]?.refresh() : views[name]?.show());
    const showView = (view, load = () => activate(view)) => {
      current = view;
      for (const v of VIEWS) {
        document.getElementById(`${v}View`).hidden = v !== view;
        document.getElementById(`tab_${v}`).setAttribute("aria-pressed", String(v === view));
      }
      dayNav.hidden = view !== "day"; // the header shows the date on Day and the page name on Trends
      document.getElementById("viewTitle").hidden = view === "day";
      load();
    };
    const remember = (view) => { try { history.replaceState(null, "", `#${view}`); } catch { /* ignore */ } };
    for (const v of VIEWS) {
      document.getElementById(`tab_${v}`).addEventListener("click", () => {
        remember(v);
        showView(v);
      });
    }
    // Switches to Day and shows that date, loading it fresh.
    const openDay = (date) => {
      remember("day");
      stale.delete("day");
      showView("day", () => views.day.open(date));
    };
    window.addEventListener("hashchange", () => showView(viewFromHash()));
    showView(viewFromHash());

    // A page left open overnight: when the day has changed, every view is stale and the visible one reloads.
    let lastDay = today();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) return;
      store.forget();
      if (today() === lastDay) return;
      lastDay = today();
      ctx.changed();
      activate(current);
    });

    const overlay = document.getElementById("settingsOverlay");
    const closeSettings = () => {
      if (!overlay.classList.contains("open")) return;
      overlay.classList.remove("open");
      if (stale.has(current)) activate(current); // a goal saved here changes the percents behind it
    };
    document.getElementById("openSettings").addEventListener("click", () => { overlay.classList.add("open"); settings.show(); });
    overlay.addEventListener("click", (e) => { if (e.target === overlay || e.target.closest("[data-close]")) closeSettings(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSettings(); });

    status.remove();
    document.getElementById("app").hidden = false;
  } catch (e) {
    status.textContent = t("loadFail", { msg: e.message });
  }
}
