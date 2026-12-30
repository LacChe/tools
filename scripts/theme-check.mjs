// Checks a theme against the default one: every value for every app, readable contrast, no image files or outside
// links, size. Used by tests/theme.test.mjs. Also: node scripts/theme-check.mjs [id] prints what is wrong.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { DEFAULT_THEME, FLAVOR } from "../shared/theme-rules.js";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
export const MAX_BYTES = 300 * 1024;

export const listThemes = () => JSON.parse(readFileSync(`${ROOT}themes/themes.json`, "utf8"));
export const appIds = () => ["hub", "login", ...JSON.parse(readFileSync(`${ROOT}tools.json`, "utf8")).map((t) => t.id)];

// { "shared.css": text, "apps/todo.css": text, ... }; binary files by name, with their bytes.
export function readTheme(id) {
  const dir = `${ROOT}themes/${id}/`;
  return Object.fromEntries(readdirSync(dir, { recursive: true }).filter((f) => statSync(dir + f).isFile())
    .map((f) => [f.replaceAll("\\", "/"), readFileSync(dir + f, f.endsWith(".woff2") ? "latin1" : "utf8")]));
}

// A copy of the default theme under another id: where a new theme starts.
export function makeTheme(base, id) {
  const scope = `[data-theme="${id}"]`;
  return Object.fromEntries(Object.entries(base).map(([path, text]) => {
    if (!path.endsWith(".css")) return [path, text.replaceAll("Default theme", `Theme ${id}`)];
    const own = text.replaceAll("Default theme", `Theme ${id}`).replace(/^:root\b/gm, scope)
      .replace(/\[data-app="/g, (m, at, all) => (/(^|,)\s*$/.test(all.slice(0, at).split("\n").pop()) ? scope + m : m));
    return [path, own];
  }));
}

// Style rules as { selector, props: {name: value} }, also those inside @media and @supports.
export function rules(css) {
  const out = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  let i = 0;
  const block = () => { // after "{": the body up to its matching "}"
    const start = i;
    for (let depth = 1; i < text.length && depth; i++) depth += text[i] === "{" ? 1 : text[i] === "}" ? -1 : 0;
    return text.slice(start, i - 1);
  };
  while (i < text.length) {
    const open = text.indexOf("{", i);
    if (open < 0) break;
    const selector = text.slice(i, open).split(";").pop().trim();
    i = open + 1;
    const body = block();
    if (/^@(media|supports)\b/.test(selector)) out.push(...rules(body));
    else if (!selector.startsWith("@")) {
      const props = {};
      for (const [, name, value] of body.matchAll(/(?:^|;)\s*(--[\w-]+|color-scheme)\s*:\s*([^;]+)/g)) props[name] = value.trim();
      out.push({ selector: selector.replace(/\s+/g, " "), props });
    }
  }
  return out;
}
const selectors = (rule) => rule.selector.split(/,(?![^(]*\))/).map((s) => s.trim());

// Every value a file sets, keyed by the selector without the theme's own part: "" is the whole page.
function values(css, id) {
  const map = new Map();
  for (const rule of rules(css ?? "")) {
    for (const selector of selectors(rule)) {
      const key = selector.replace(`[data-theme="${id}"]`, "").replace(/^:root/, "").trim();
      map.set(key, { ...map.get(key), ...rule.props });
    }
  }
  return map;
}

const required = (apps) => ["shared.css", "icons.css", "words.js", "art.js", ...apps.map((a) => `apps/${a}.css`)];

function missing({ id, files, base, apps }) {
  const out = required(apps).filter((f) => !(f in files)).map((f) => `${f} is not there`);
  for (const [path, css] of Object.entries(base)) {
    if (!path.endsWith(".css") || !(path in files)) continue;
    const own = values(files[path], id);
    for (const [key, props] of values(css, DEFAULT_THEME)) {
      for (const name of Object.keys(props)) if (!(name in (own.get(key) ?? {}))) out.push(`${path}: ${key || "shared"} has no ${name}`);
    }
  }
  if (id !== DEFAULT_THEME) {
    for (const [path, css] of Object.entries(files)) {
      if (!path.endsWith(".css")) continue;
      for (const rule of rules(css)) {
        for (const s of selectors(rule)) {
          // Keyframe steps and font faces have no page selector.
          if (!/^(from|to|[\d.]+%)$/.test(s) && !s.includes(`[data-theme="${id}"]`)) out.push(`${path}: "${s}" is not limited to [data-theme="${id}"]`);
        }
      }
    }
  }
  return out;
}

// Colours as [r, g, b] with 0-255 parts, following var(). null: cannot be checked.
function colour(value, vars, depth = 0) {
  if (!value || depth > 8) return null;
  const via = value.match(/^var\((--[\w-]+)\)$/);
  if (via) return colour(vars[via[1]], vars, depth + 1);
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  const rgb = value.match(/^rgb\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*\)$/);
  return rgb ? rgb.slice(1).map(Number) : null;
}
const light = (rgb) => rgb.map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

// Text 4.5:1; large marks, icons and control edges 3:1.
const PAIRS = [
  ["--text", "--bg", 4.5], ["--text", "--surface", 4.5], ["--text", "--surface-hover", 4.5],
  ["--muted", "--bg", 4.5], ["--muted", "--surface", 4.5], ["--text-soft", "--panel-bg-top", 4.5], ["--text-soft", "--panel-bg-bottom", 4.5],
  ["--on-accent", "--accent", 4.5], ["--danger", "--bg", 4.5], ["--danger", "--surface", 4.5], ["--success", "--bg", 4.5],
  ["--accent", "--bg", 3], ["--accent-2", "--bg", 3], ["--border", "--bg", 3], ["--faint", "--bg", 3],
];
const MEANING = /^--(cat|macro|cycle|book|icon)-(?!.*(width|opacity|dash))/; // colours that carry meaning, and icon paint

function contrast({ id, files, base, apps }) {
  const out = [];
  for (const app of apps) {
    const layers = [[base, DEFAULT_THEME, "shared.css"], [base, DEFAULT_THEME, `apps/${app}.css`], [base, DEFAULT_THEME, "icons.css"]];
    if (id !== DEFAULT_THEME) layers.push([files, id, "shared.css"], [files, id, `apps/${app}.css`], [files, id, "icons.css"]);
    const vars = {};
    for (const [set, owner, path] of layers) {
      for (const [key, props] of values(set[path], owner)) if (key === "" || key === `[data-app="${app}"]`) Object.assign(vars, props);
    }
    const meaning = Object.keys(vars).filter((n) => MEANING.test(n)).map((n) => [n, n.startsWith("--icon") ? "--surface" : "--bg", 3]);
    for (const [fg, bg, floor] of [...PAIRS, ...meaning]) {
      const [a, b] = [colour(vars[fg], vars), colour(vars[bg], vars)];
      if (!a || !b) out.push(`${app}: ${fg} on ${bg} cannot be checked, use #rrggbb or rgb()`);
      else if (ratio(a, b) < floor) out.push(`${app}: ${fg} on ${bg} is ${ratio(a, b).toFixed(2)}, needs ${floor}`);
    }
    // Controls must not shrink.
    const before = {};
    for (const [key, props] of values(base["shared.css"], DEFAULT_THEME)) if (key === "") Object.assign(before, props);
    for (const name of Object.keys(before).filter((n) => n.startsWith("--control-height"))) {
      if (parseFloat(vars[name]) < parseFloat(before[name])) out.push(`${app}: ${name} is smaller than the default's ${before[name]}`);
    }
  }
  return out;
}

function fileProblems({ files }) {
  const out = [];
  let bytes = 0;
  for (const [path, text] of Object.entries(files)) {
    bytes += Buffer.byteLength(text, path.endsWith(".woff2") ? "latin1" : "utf8");
    if (!/\.(css|js|json|md|woff2)$/.test(path)) out.push(`${path}: only CSS, JS, JSON, notes and woff2 fonts belong in a theme`);
    if (path.endsWith(".woff2") || path.endsWith(".md")) continue;
    if (/(https?:)?\/\/(?!www\.w3\.org)[\w-]+\.[a-z]{2,}/i.test(text)) out.push(`${path}: an outside link`);
    if (/data:image|<image\b/i.test(text)) out.push(`${path}: an embedded image`);
  }
  if (bytes > MAX_BYTES) out.push(`${Math.round(bytes / 1024)} KB, over 300 KB`);
  if (/\b(fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|sendBeacon)\b|document\.cookie|\bimport\s*\(/.test(files["art.js"] ?? "")) {
    out.push("art.js reads storage or the network");
  }
  if (files["words.js"]) {
    const window = {};
    vm.runInNewContext(files["words.js"], { window });
    const words = window.hubWords ?? {};
    const keys = (lang) => Object.entries(words[lang] ?? {}).flatMap(([app, strings]) => Object.keys(strings).map((k) => `${app}.${k}`));
    for (const lang of Object.keys(words)) {
      for (const key of keys(lang)) if (!FLAVOR.includes(key.split(".")[1])) out.push(`words.js: ${key} is not a string a theme may change`);
    }
    for (const key of new Set([...keys("en"), ...keys("zh")])) {
      if (!key.startsWith("sfdx.") && !(keys("en").includes(key) && keys("zh").includes(key))) out.push(`words.js: ${key} needs both en and zh`);
    }
  }
  return out;
}

export function checkTheme(theme) {
  const of = (kind, messages) => messages.map((message) => ({ kind, message }));
  return [...of("missing", missing(theme)), ...of("contrast", contrast(theme)), ...of("file", fileProblems(theme))];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const base = readTheme(DEFAULT_THEME);
  for (const id of process.argv[2] ? [process.argv[2]] : listThemes().map((t) => t.id)) {
    const found = checkTheme({ id, files: readTheme(id), base, apps: appIds() });
    console.log(`${id}: ${found.length} problem(s)`);
    for (const p of found) console.log(`  [${p.kind}] ${p.message}`);
  }
}
