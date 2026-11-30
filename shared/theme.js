// The chosen theme of each app, saved per device under hub.theme.<app id>; no value means the default.
// A plain script, loaded in <head> before the stylesheets, so a page never flashes its default theme.
(() => {
  const read = (app) => {
    try { return localStorage.getItem(`hub.theme.${app}`); } catch { return null; }
  };
  // Marks an element as showing an app's theme.
  window.applyTheme = (el, app) => {
    el.dataset.app = app;
    const theme = read(app);
    if (theme) el.dataset.theme = theme;
  };
  const root = document.documentElement;
  window.applyTheme(root, root.dataset.app);
})();
