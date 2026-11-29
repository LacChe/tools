// Boot and wiring only: auth, access check, tabs. No data logic and no DOM beyond the shell.
import { sb, requireAuth } from "../../auth.js";
import { t, applyStatic } from "./i18n.js?v=7";
import { createStore } from "./store.js?v=5";
import * as prefs from "./prefs.js?v=1";
import { mount as mountSettings } from "./settings.js?v=2";
import { mount as mountDay } from "./day.js?v=4";
import { mount as mountPresets } from "./presets.js?v=2";
import { mount as mountWeight } from "./weight.js?v=4";
import { mount as mountTrends } from "./trends.js?v=3";
import { today } from "../../shared/dates.js";

applyStatic();
await requireAuth();
const status = document.getElementById("status");

const { data, error } = await sb.from("hub_app_access").select("app_id").eq("app_id", "nutrition");
if (error) status.textContent = t("loadFail", { msg: error.message });
else if (!data.length) status.textContent = t("noAccess");
else {
  try {
    const store = createStore(sb);
    await store.goals(); // proves the tables exist and are readable before the page is shown

    // Views get this context. changed() marks every view stale; a stale view is refreshed the next time it is shown.
    const views = {};
    const stale = new Set();
    const ctx = { store, t, prefs, today, openDay: (date) => openDay(date), changed: () => { for (const v of Object.keys(views)) stale.add(v); } };
    views.day = mountDay(document.getElementById("dayView"), ctx);
    views.presets = mountPresets(document.getElementById("presetsView"), ctx);
    views.weight = mountWeight(document.getElementById("weightView"), ctx);
    views.trends = mountTrends(document.getElementById("trendsView"), ctx);
    const settings = mountSettings(document.getElementById("settingsBody"), ctx);

    // Tabs: all views live in this page; the current one is kept in the URL hash.
    const VIEWS = ["day", "presets", "weight", "trends"];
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
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", () => showView(viewFromHash()));
    showView(viewFromHash());

    // A page left open overnight: when the day has changed, every view is stale and the visible one reloads.
    let lastDay = today();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden || today() === lastDay) return;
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
