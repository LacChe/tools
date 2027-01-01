// Themes. Examples TH1-TH8, confirmed by the owner. TH4 also records where the default theme, whose look was kept as
// it was, misses a limit today; no other theme gets that allowance.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { checkTheme, makeTheme, readTheme, appIds, listThemes } from "../scripts/theme-check.mjs";
import { resolveTheme, themeOptions, keepTheme, DEFAULT_THEME } from "../shared/theme-rules.js";
import { servedFiles } from "../scripts/precache-list.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const themes = listThemes();
const base = readTheme(DEFAULT_THEME);
const apps = appIds();
const problems = (files, kind, id = "sample") => checkTheme({ id, files, base, apps }).filter((p) => p.kind === kind).map((p) => p.message);

// What shared/theme.js does on a page, with a chosen theme saved.
function openPage(app, saved) {
  let written = "";
  const root = { dataset: { app } };
  const document = { documentElement: root, currentScript: { src: "https://x.example/tools/shared/theme.js?v=2" }, write: (html) => { written += html; } };
  const window = {};
  vm.runInNewContext(read("shared/theme.js"), { document, window, URL, localStorage: { getItem: () => saved } });
  return { written, root, window };
}

test("TH1 a theme chosen in the hub is what every app shows", () => {
  for (const app of apps) {
    const { written, root } = openPage(app, "sample");
    assert.equal(root.dataset.theme, "sample");
    for (const file of ["shared.css", `apps/${app}.css`, "words.js", "art.js"]) assert.ok(written.includes(`themes/sample/${file}`), `${app}: ${file}`);
  }
  assert.equal(openPage("todo", null).written, "");
  assert.equal(openPage("todo", DEFAULT_THEME).written, "");
});

test("TH1 every page loads the default theme for its app, then the chosen one", () => {
  const pages = { hub: "index.html", login: "login.html", "sfdx/soql": "tools/sfdx/soql.html" };
  for (const app of apps) if (app !== "hub" && app !== "login") pages[app] = `tools/${app}/index.html`;
  for (const [name, path] of Object.entries(pages)) {
    const html = read(path);
    const app = name.split("/")[0];
    const at = [`base.css`, `themes/default/shared.css`, `themes/default/apps/${app}.css`, `shared/theme.js`].map((f) => html.indexOf(f));
    assert.ok(at.every((n, i) => n >= 0 && (i === 0 || n > at[i - 1])), `${path}: ${at}`);
    assert.ok(html.lastIndexOf('rel="stylesheet"') < at[3], `${path}: theme.js must follow the stylesheets`);
  }
});

test("TH2 a saved theme that no longer exists shows the default", () => {
  assert.equal(resolveTheme("gone", themes), DEFAULT_THEME);
  assert.equal(resolveTheme(null, themes), DEFAULT_THEME);
  assert.equal(resolveTheme("sample", [...themes, { id: "sample" }]), "sample");
  // The page itself keeps the default files under any choice, so missing files leave the default look.
  assert.ok(!openPage("todo", "gone").written.includes("themes/default"));
});

test("TH3 a theme missing a value for any app is named", () => {
  const files = makeTheme(base, "sample");
  assert.deepEqual(problems(files, "missing"), []);
  files["apps/expenses.css"] = files["apps/expenses.css"].replace(/--cat-food:[^;]*;/, "");
  files["shared.css"] = files["shared.css"].replace(/--radius:[^;]*;/, "");
  const found = problems(files, "missing").join("\n");
  assert.match(found, /apps\/expenses\.css.*--cat-food/);
  assert.match(found, /shared\.css.*--radius/);
});

// Where the default look is under a limit today. It must not get worse, and a fixed one is removed from here.
const KNOWN = JSON.parse(read("tests/theme-known-contrast.json"));

test("TH4 a theme below a contrast limit is named", () => {
  const files = makeTheme(base, "sample");
  files["shared.css"] = files["shared.css"].replace(/--text:[^;]*;/, "--text: #222222;");
  assert.ok(problems(files, "contrast").some((m) => /--text on --bg/.test(m)));
  for (const { id } of themes) {
    const found = problems(readTheme(id), "contrast", id);
    assert.deepEqual(found, id === DEFAULT_THEME ? KNOWN : [], id);
  }
});

test("TH5 an image file, an outside link or too much weight fails", () => {
  const broken = (change) => { const files = makeTheme(base, "sample"); change(files); return problems(files, "file"); };
  assert.deepEqual(broken(() => {}), []);
  assert.match(broken((f) => { f["paper.png"] = "x"; })[0], /paper\.png/);
  assert.match(broken((f) => { f["shared.css"] += '[data-theme="sample"] body { background: url(https://example.com/a); }'; })[0], /outside link/);
  assert.match(broken((f) => { f["art.js"] += 'const u = "data:image/png;base64,AAAA";'; })[0], /image/);
  assert.match(broken((f) => { f["art.js"] += `//${"x".repeat(300 * 1024)}`; })[0], /300 KB/);
});

test("TH5 every theme in the repo passes all checks but the recorded contrast ones", () => {
  for (const { id, files } of themes) {
    const own = readTheme(id);
    assert.deepEqual([...files].sort(), Object.keys(own).sort(), `themes.json lists ${id}'s files`);
    assert.deepEqual(checkTheme({ id, files: own, base, apps }).filter((p) => p.kind !== "contrast"), [], id);
  }
});

// Cache storage as maps.
function fakeCaches(load) {
  const all = new Map();
  return {
    all,
    keys: async () => [...all.keys()],
    delete: async (name) => all.delete(name),
    open: async (name) => {
      if (!all.has(name)) all.set(name, new Map());
      const saved = all.get(name);
      return {
        addAll: async (urls) => { const got = await Promise.all(urls.map(load)); urls.forEach((u, i) => saved.set(String(u.url ?? u), got[i])); },
        match: async (u) => saved.get(String(u)),
        put: async (u, v) => { saved.set(String(u), v); },
      };
    },
  };
}
await import("../sw-rules.js");
const { cacheNameFor, staleCaches, networkFirst } = globalThis.swRules;
const ROOT = "https://x.example/tools/";

test("TH6 a chosen theme shows in full with no connection, also after an app update", async () => {
  const served = servedFiles(["themes/themes.json", "themes/default/shared.css", "themes/sample/shared.css", "preview/index.html"]);
  assert.deepEqual(served, ["themes/default/shared.css", "themes/themes.json"]);
  const caches = fakeCaches(async (u) => `copy of ${u}`);
  await keepTheme("old", ["shared.css"], { caches, root: ROOT });
  await keepTheme("sample", ["shared.css", "apps/todo.css"], { caches, root: ROOT });
  assert.deepEqual([...caches.all.keys()], ["theme-sample"], "only the chosen theme is kept");
  assert.deepEqual(staleCaches([...caches.all.keys(), "hub-1"], "hub-2"), ["hub-1"]);
  const key = `${ROOT}themes/sample/apps/todo.css`;
  assert.equal(cacheNameFor(key, ROOT, "hub-2"), "theme-sample");
  assert.equal(cacheNameFor(`${ROOT}themes/default/shared.css`, ROOT, "hub-2"), "hub-2");
  assert.equal(cacheNameFor(`${ROOT}themes/themes.json`, ROOT, "hub-2"), "hub-2");
  const cache = await caches.open("theme-sample");
  const down = async () => { throw new TypeError("offline"); };
  assert.equal(await networkFirst(key, {}, { load: down, match: cache.match, put: cache.put }), `copy of ${key}`);
});

test("TH6 a theme that cannot be saved whole leaves the old one in place", async () => {
  const caches = fakeCaches(async (u) => { if (String(u).includes("broken")) throw new Error("offline"); return "ok"; });
  await keepTheme("sample", ["shared.css"], { caches, root: ROOT });
  await assert.rejects(keepTheme("broken", ["shared.css"], { caches, root: ROOT }));
  assert.ok(caches.all.has("theme-sample"));
});

test("TH7 with no connection, a theme that is not saved cannot be chosen", () => {
  const list = [{ id: DEFAULT_THEME }, { id: "saved" }, { id: "other" }];
  const enabled = (online) => themeOptions(list, "saved", online).map((o) => o.enabled);
  assert.deepEqual(enabled(false), [true, true, false]);
  assert.deepEqual(enabled(true), [true, true, true]);
});

test("TH8 a new app without a file in every theme is named", () => {
  const files = makeTheme(base, "sample");
  const found = checkTheme({ id: "sample", files, base, apps: [...apps, "garden"] }).map((p) => p.message).join("\n");
  assert.match(found, /apps\/garden\.css/);
});

test("FO1 a theme's fonts are its own files, saved with it, and text shows while they load", () => {
  for (const id of ["attentive-dark", "hearthside-apothecary"]) {
    const saved = listThemes().find((t) => t.id === id).files;
    const faces = readTheme(id)["shared.css"].match(/@font-face\s*\{[^}]*\}/g) ?? [];
    assert.ok(faces.length, `${id} has fonts`);
    for (const face of faces) {
      const path = face.match(/url\("?(fonts\/[^")]+\.woff2)"?\)/)?.[1];
      assert.ok(saved.includes(path), `${id}: ${path} is saved for offline use`);
      assert.match(face, /font-display:\s*swap/);
    }
  }
});

test("FO2 a saved font is used without asking the server", async () => {
  const key = `${ROOT}themes/sample/fonts/a.woff2`;
  let asked = 0;
  const load = async () => { asked++; throw new TypeError("offline"); };
  assert.equal(await networkFirst(key, {}, { load, match: async () => "saved", put: async () => {} }), "saved");
  assert.equal(asked, 0);
});
