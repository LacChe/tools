// Shimmering Void (theme id attentive-dark). The expected results are the ones in the approved story, docs/stories/attentive-dark.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { readTheme } from "../scripts/theme-check.mjs";

const files = readTheme("attentive-dark");
const window = {};
vm.runInNewContext(files["art.js"], { window });
const rules = window.hubArtRules;

test("AD6 only the end-of-list line is reworded", () => {
  const w = {};
  vm.runInNewContext(files["words.js"], { window: w });
  assert.deepEqual(JSON.parse(JSON.stringify(w.hubWords)), {
    en: { "*": { end: "End of record." } },
    zh: { "*": { end: "记录到此为止。" } },
  });
});

test("AD9 a save draws no arc", () => {
  assert.ok(!/createElementNS|<path/.test(files["art.js"]));
});

test("AD7 the art reads nothing recorded: the only text it looks at is whether a loading line shows", () => {
  const art = files["art.js"];
  assert.ok(!/\.value\b|innerText|innerHTML|querySelector|supabase/.test(art));
  assert.equal(art.match(/textContent/g).length, 1);
});

test("AD11 the glow swells and fades once per 7 s", () => {
  assert.equal(rules.breath(0), 0.55);
  assert.equal(rules.breath(3500), 1);
  assert.equal(rules.breath(7000), 0.55);
});

test("AD13 a save stretches and shakes the dots, settled within 2 s", () => {
  assert.equal(rules.surge(0), 0);
  assert.equal(rules.surge(150) > 0.8, true);
  assert.equal(rules.surge(2000), 0);
});

test("AD13 the stretch fades to nothing, so the spiral returns to rest without a jump", () => {
  assert.ok(rules.trail(0).every((weight) => weight === 0));
  assert.ok(rules.trail(rules.surge(1999)).every((weight) => weight < 0.001));
  assert.ok(rules.trail(1).every((weight) => weight > 0));
});

test("AD16 loading only speeds up the flow", () => {
  assert.ok(rules.flowSpeed(true) >= rules.flowSpeed(false) * 4);
});

test("AD16 the edges of every kind of box are lit from one point in the view, so it changes while scrolling", () => {
  const css = files["shared.css"];
  for (const box of [".card", ".panel", ".row", ".ex-row", ".hist-row", ".entry-row", ".tool-card", ".tile"]) {
    assert.ok(css.includes(`[data-theme="attentive-dark"] ${box}`), box);
  }
  assert.match(css, /radial-gradient\(circle at 32% 30%/);
  assert.match(css, /background-attachment: scroll, fixed, scroll/);
});

test("AD17 every hub icon is silver, lit from the same point as the box edges", () => {
  const css = readFileSync("themes/attentive-dark/apps/hub.css", "utf8");
  for (const { id, icon } of JSON.parse(readFileSync("tools.json", "utf8"))) {
    assert.ok(css.includes(`::after { -webkit-mask-image: url(../../../${icon})`), id);
  }
  assert.match(css, /--icon-1: #[0-9a-f]{6};[\s\S]*--icon-4: #[0-9a-f]{6};/);
  assert.doesNotMatch(css, /visibility:\s*hidden/);
  assert.match(css, /radial-gradient\(circle at 32% 30%, color-mix\(in srgb, var\(--rim\) 78%, transparent\), transparent 18vmax\) fixed/);
  assert.match(files["shared.css"], /--rim: #d6dbe0/);
  assert.match(files["shared.css"], /border-right-color: transparent/);
  assert.match(files["shared.css"], /radial-gradient\(circle at 32% 30%, var\(--rim\), transparent 18vmax\)/);
});

test("AD18 the hub entry pulse sweeps once across the grid and respects reduced motion", () => {
  const css = readFileSync("themes/attentive-dark/apps/hub.css", "utf8");
  const hub = readFileSync("hub.js", "utf8");
  assert.match(hub, /if \(items\.length && !hubEntryPulsePlayed\)/);
  assert.match(css, /#grid\.entry-pulse::after/);
  assert.match(css, /linear-gradient\(102deg/);
  assert.match(css, /animation: hub-entry-pulse 1\.25s ease-out 1 both/);
  assert.match(css, /prefers-reduced-motion:\s*reduce[\s\S]*#grid\.entry-pulse::after \{ animation: none; \}/);
});

test("AD16 one hub icon shimmers at a time, at random intervals, never twice running", () => {
  assert.ok(rules.shimmerDelay(0) >= 2000);
  assert.ok(rules.shimmerDelay(1) > rules.shimmerDelay(0));
  for (const random of [0, 0.5, 0.999]) assert.notEqual(rules.pickTile(4, 2, random), 2);
  assert.equal(rules.pickTile(1, 0, 0.5), 0);
});
