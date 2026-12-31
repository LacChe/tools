// The Attentive Dark. The expected results are the ones in the approved story, docs/stories/attentive-dark.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { readTheme } from "../scripts/theme-check.mjs";

const files = readTheme("attentive-dark");
const window = {};
vm.runInNewContext(files["art.js"], { window });
const rules = window.hubArtRules;

test("AD1 a blink comes once per 40 to 90 s", () => {
  assert.equal(rules.blinkDelay(0), 40000);
  assert.equal(rules.blinkDelay(1), 90000);
});

test("AD2 a blink goes out over 400 ms, stays dark 600 ms, returns", () => {
  assert.equal(rules.blinkLight(0), 1);
  assert.equal(rules.blinkLight(200), 0.5);
  for (const ms of [400, 700, 1000]) assert.equal(rules.blinkLight(ms), 0, `${ms}`);
  assert.equal(rules.blinkLight(rules.BLINK_MS), 1);
});

test("AD3 the notice: stars slide, everything holds, stars ease back", () => {
  assert.equal(rules.noticeShift(0), 0);
  assert.equal(rules.noticeShift(600), 1);
  assert.equal(rules.noticeShift(1300), 1);
  assert.equal(rules.noticeShift(2000), 0);
});

test("AD4 the two stars of a blink are neighbours", () => {
  const stars = [{ x: 0.1, y: 0.1 }, { x: 0.12, y: 0.11 }, { x: 0.9, y: 0.9 }];
  assert.deepEqual([...rules.pair(stars, 0)], [0, 1]);
});

test("AD5 after a minute one more star appears, on its side (lower left)", () => {
  assert.equal(rules.LINGER_MS, 60000);
  assert.ok(rules.LINGER_STAR.x < 0.5 && rules.LINGER_STAR.y > 0.5);
});

test("AD6 only the end-of-list line is reworded", () => {
  const w = {};
  vm.runInNewContext(files["words.js"], { window: w });
  assert.deepEqual(JSON.parse(JSON.stringify(w.hubWords)), {
    en: { "*": { end: "End of record." } },
    zh: { "*": { end: "记录到此为止。" } },
  });
});

test("AD7 it is never tied to what was recorded: the art reads no data", () => {
  assert.ok(!/\.value\b|textContent|innerText|innerHTML|querySelector/.test(files["art.js"]));
  assert.ok(!readFileSync(new URL("../themes/attentive-dark/art.js", import.meta.url), "utf8").includes("supabase"));
});
