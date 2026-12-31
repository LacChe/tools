// The Hearthside Apothecary. The expected results are the ones in the approved story,
// docs/stories/hearthside-apothecary.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { readTheme } from "../scripts/theme-check.mjs";

const files = readTheme("hearthside-apothecary");
const window = {};
vm.runInNewContext(files["art.js"], { window });
const rules = window.hubArtRules;
const story = readFileSync(new URL("../docs/stories/hearthside-apothecary.md", import.meta.url), "utf8");

test("HA1 the words are the ones in the story's table", () => {
  const w = {};
  vm.runInNewContext(files["words.js"], { window: w });
  const rows = [...story.matchAll(/^\| (\S+) · `(\w+)` \| (.+?) \| (.+?) \|$/gm)];
  assert.equal(rows.length, 20);
  const ids = { All: "*", "To-do": "todo" };
  for (const [, app, key, en, zh] of rows) {
    const id = ids[app] ?? app.toLowerCase();
    assert.equal(w.hubWords.en[id]?.[key], en, `${app} ${key}`);
    assert.equal(w.hubWords.zh[id]?.[key], zh, `${app} ${key}`);
  }
});

test("HA2 Old Copper waits while loading, Cinder sleeps at the end of a list, an empty line has neither", () => {
  assert.equal(rules.resident(["status"], "Loading…"), "copper");
  assert.equal(rules.resident(["list-end"], "That’s every jar, dear."), "cinder");
  assert.equal(rules.resident(["list-end"], ""), null);
  assert.equal(rules.resident(["status"], "  "), null);
});

test("HA3 Old Copper puffs three small curls of steam", () => {
  assert.equal(rules.STEAM_CURLS, 3);
});

test("HA4 after a save a cork pops into one jar, then it is sealed, all within 2 seconds", () => {
  const start = rules.doneFrame(0), end = rules.doneFrame(rules.DONE_MS);
  assert.equal(rules.DONE_MS, 2000);
  assert.deepEqual([start.cork, start.seal], [0, 0]);
  assert.deepEqual([end.cork, end.seal], [1, 1]);
  assert.equal(rules.doneFrame(700).seal, 0, "the cork goes in first");
  assert.equal(rules.doneFrame(700).cork, 1);
});

test("HA6 Bristle naps only beside an empty list, not a caption", () => {
  const words = { "*": { loading: "Old Copper is thinking about it…" }, todo: { empty: "Nothing to do. Bristle checked twice." } };
  assert.equal(rules.isEmptyList("Nothing to do. Bristle checked twice.", words), true);
  assert.equal(rules.isEmptyList("Filled: logged. Tap a day to open it.", words), false);
  assert.equal(rules.isEmptyList("", words), false);
});

test("HA7 only one resident moves: the jar, then Copper, Cinder, Bristle, Wick", () => {
  assert.equal(rules.mover(["wick", "bristle"]), "bristle");
  assert.equal(rules.mover(["cinder", "copper", "wick"]), "copper");
  assert.equal(rules.mover(["copper", "jar"]), "jar");
  assert.equal(rules.mover(["wick"]), "wick");
  assert.equal(rules.mover([]), null);
});

test("HA5 the art reads no data", () => {
  assert.ok(!/\.value\b|innerText|innerHTML/.test(files["art.js"]));
  assert.ok(!files["art.js"].includes("supabase"));
});
