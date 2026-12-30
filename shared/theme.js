// The chosen theme, one for the hub and every app, saved per device under "hub.theme"; no value means the default.
// A plain script, loaded in <head> after the page's stylesheets: the default theme's files are linked by the page
// itself, and a chosen theme's are written after them, so they win and the page never flashes the default. A file that
// is missing leaves the default in its place.
(() => {
  const root = new URL("../", document.currentScript.src).href;
  let theme = null;
  try { theme = localStorage.getItem("hub.theme"); } catch { /* storage unavailable: the default */ }
  // preview/ shows any theme without changing the saved choice.
  theme = document.documentElement.dataset.previewTheme || theme;
  if (!/^[a-z0-9-]+$/.test(theme ?? "") || theme === "default") theme = null;
  // Marks an element as showing an app: the hub's tiles use it so each icon takes its own app's paint.
  window.applyTheme = (el, app) => {
    el.dataset.app = app;
    if (theme) el.dataset.theme = theme;
  };
  const app = document.documentElement.dataset.app;
  window.applyTheme(document.documentElement, app);
  if (!theme) return;
  const base = `${root}themes/${theme}/`;
  const css = ["shared.css", `apps/${app}.css`, "icons.css"].map((file) => `<link rel="stylesheet" href="${base}${file}">`);
  const scripts = ["words.js", "art.js"].map((file) => `<script src="${base}${file}"></script>`);
  document.write([...css, ...scripts, `<script type="module" src="${root}shared/theme-slots.js"></script>`].join(""));
})();
