// Theme rules: which theme to show, what can be chosen, what a theme may reword and where its art goes. Also saving a
// theme's files on the device. No page code; cache storage is passed in.

export const DEFAULT_THEME = "default";
export const THEME_KEY = "hub.theme"; // shared/theme.js reads the same key

// The saved choice if that theme still exists, else the default. themes: themes/themes.json.
export const resolveTheme = (saved, themes) => (themes.some((t) => t.id === saved) ? saved : DEFAULT_THEME);

// With no connection only the default (precached) and the theme in use (saved) can be shown.
export const themeOptions = (themes, current, online) =>
  themes.map((t) => ({ ...t, enabled: online || t.id === DEFAULT_THEME || t.id === current }));

// Saves every file of a theme in a cache of its own, then drops any other theme's. All or nothing: if a file cannot be
// fetched this throws and what was saved before stays.
export async function keepTheme(id, files, { caches, root }) {
  const name = `theme-${id}`;
  if (id !== DEFAULT_THEME) await (await caches.open(name)).addAll(files.map((f) => new URL(`themes/${id}/${f}`, root).href));
  const old = (await caches.keys()).filter((n) => n.startsWith("theme-") && n !== name);
  await Promise.all(old.map((n) => caches.delete(n)));
}

// The strings a theme may reword. Labels of buttons, fields and apps are never among them.
export const FLAVOR = [
  "loading", "end", "empty", "noSets", "noHistory", "prHint", "prNoData", "noExercises", "noRoutines", "noRoutinesYet",
  "noMatch", "noRange", "noEntries", "noGoals", "noWeights", "noPercent", "noFoods", "notEnough",
];

// words: one language of a theme's words.js, { "*": {...every app}, <app id>: {...} }.
export function themedStrings(strings, words, app) {
  const own = { ...words?.["*"], ...words?.[app] };
  const allowed = Object.entries(own).filter(([key]) => FLAVOR.includes(key) && key in strings);
  return { ...strings, ...Object.fromEntries(allowed) };
}

// Where art can go: the slot and the elements it means. Themes style these selectors in CSS, or draw into them from
// art.js. "done" has no element: it is the moment after a save.
export const SLOTS = {
  backdrop: "body",
  header: ".bar",
  panel: ".panel, .card",
  divider: ".sec-title, .section-label",
  empty: ".empty",
  wait: ".status, .list-end",
  tile: ".tile",
  done: null,
};
