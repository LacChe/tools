// Starts a theme as a copy of the default: node scripts/new-theme.mjs <id> "<English name>" "<中文名>"
// It writes themes/<id>/ and adds it to themes/themes.json. Run it again with only the id after adding files (fonts,
// story.md) to refresh the list of files the theme saves for offline use.
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { makeTheme, readTheme, listThemes } from "./theme-check.mjs";

const [id, nameEn, nameZh] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(id ?? "")) throw new Error("usage: node scripts/new-theme.mjs <id> \"<name>\" \"<名称>\"");
const root = fileURLToPath(new URL("../themes/", import.meta.url));
if (!existsSync(root + id)) {
  for (const [path, text] of Object.entries(makeTheme(readTheme("default"), id))) {
    mkdirSync(dirname(`${root}${id}/${path}`), { recursive: true });
    writeFileSync(`${root}${id}/${path}`, text);
  }
}
const themes = listThemes();
const entry = themes.find((t) => t.id === id) ?? themes[themes.push({ id, name_en: nameEn ?? id, name_zh: nameZh ?? nameEn ?? id }) - 1];
entry.files = Object.keys(readTheme(id)).filter((f) => !f.endsWith(".md")).sort();
writeFileSync(`${root}themes.json`, `[\n${themes.map((t) => `  ${JSON.stringify(t)}`).join(",\n")}\n]\n`);
