// Expected results come from the confirmed examples (IDs) in the user stories doc, not from the code.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import vm from "node:vm";
import { localISO, parseISO, addDays, today } from "../shared/dates.js";
import { parseNum, round } from "../shared/numbers.js";
import { createI18n } from "../shared/i18n.js";
import { visibleTools } from "../hub-rules.js";

// Dates ----------------------------------------------------------------------------------------
test("S1.1 today is the local date, not the UTC date", () => {
  assert.equal(localISO(new Date(2026, 11, 5, 23, 30)), "2026-12-05"); // 23:30 local; UTC could already be the 6th
  assert.equal(localISO(new Date(2026, 0, 1, 0, 5)), "2026-01-01");
  assert.match(today(), /^\d{4}-\d{2}-\d{2}$/);
});

test("S1.2 adding days rolls over months", () => {
  assert.equal(addDays("2026-01-31", 1), "2026-02-01");
  assert.equal(addDays("2026-01-31", 30), "2026-03-02");
});

test("S1.3 subtracting days, leap years included", () => {
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(addDays("2028-03-01", -1), "2028-02-29");
});

test("S1.4 days move by whole days across a clock change", () => {
  for (const [from, n, to] of [["2026-03-28", 2, "2026-03-30"], ["2026-10-24", 2, "2026-10-26"], ["2026-03-07", 2, "2026-03-09"], ["2026-11-01", -1, "2026-10-31"]]) {
    assert.equal(addDays(from, n), to);
  }
  assert.equal(parseISO("2026-03-08").getHours(), 0);
});

// Numbers --------------------------------------------------------------------------------------
test("S2.1 a comma or a dot reads as a decimal point", () => {
  assert.equal(parseNum("4,5"), 4.5);
  assert.equal(parseNum("4.5"), 4.5);
});

test("S2.2 empty or spaces is empty, not 0", () => {
  assert.equal(parseNum(""), null);
  assert.equal(parseNum("   "), null);
});

test("S2.3 junk is not a number", () => {
  for (const text of ["abc", "1e5", "-3", "1.2.3", "4."]) assert.ok(Number.isNaN(parseNum(text)), text);
  assert.equal(parseNum(".5"), 0.5);
});

test("S2.4 rounding goes by the number as typed", () => {
  assert.equal(round(2.005, 2), 2.01);
  assert.equal(round(1.005, 2), 1.01);
  assert.equal(round(1.004, 2), 1);
  assert.equal(round(-1.005, 2), -1.01);
  assert.equal(round(154.3234, 2), 154.32);
  assert.equal(round(5, 1), 5);
  assert.equal(round(1e-9, 2), 0);
});

// Language -------------------------------------------------------------------------------------
const withStorage = (data, fn) => {
  const saved = [];
  globalThis.localStorage = {
    getItem: (k) => { if (data === "blocked") throw new Error("blocked"); return data[k] ?? null; },
    setItem: (k, v) => { if (data === "blocked") throw new Error("blocked"); saved.push([k, v]); data[k] = v; },
  };
  globalThis.document = { documentElement: {}, title: "", querySelectorAll: () => [] };
  try { return fn(saved); } finally { delete globalThis.localStorage; delete globalThis.document; }
};
const strings = { en: { title: "App", hi: "Hello {name}!", onlyEn: "English only" }, zh: { title: "应用", hi: "你好 {name}！" } };

test("S3.1 the language saved in the hub is used", () => {
  withStorage({ "hub.lang": "zh" }, () => assert.equal(createI18n({ strings }).getLang(), "zh"));
});

test("S3.2 an old per-app choice is used when the hub has none", () => {
  withStorage({ "expenses.lang": "zh" }, () => assert.equal(createI18n({ strings }).getLang(), "zh"));
  withStorage({ "exercise.lang": "zh" }, () => assert.equal(createI18n({ strings }).getLang(), "zh"));
  withStorage({ "hub.lang": "en", "expenses.lang": "zh" }, () => assert.equal(createI18n({ strings }).getLang(), "en"));
});

test("S3.3 nothing saved, or another language, is English", () => {
  withStorage({}, () => assert.equal(createI18n({ strings }).getLang(), "en"));
  withStorage({ "hub.lang": "fr" }, () => assert.equal(createI18n({ strings }).getLang(), "en"));
});

test("S3.4 blocked storage is English with no error", () => {
  withStorage("blocked", () => {
    const i = createI18n({ strings });
    assert.equal(i.getLang(), "en");
    i.setLang("zh"); // still applies for this visit
    assert.equal(i.getLang(), "zh");
  });
});

test("S3.5 values fill {name}; a missing one leaves it blank", () => {
  withStorage({}, () => {
    const { t } = createI18n({ strings });
    assert.equal(t("hi", { name: "Ann" }), "Hello Ann!");
    assert.equal(t("hi"), "Hello !");
  });
});

test("S3.6 missing Chinese shows English; a missing key shows the key", () => {
  withStorage({ "hub.lang": "zh" }, () => {
    const { t } = createI18n({ strings });
    assert.equal(t("onlyEn"), "English only");
    assert.equal(t("nope"), "nope");
    assert.equal(t("title"), "应用");
  });
});

test("S3.7 a name is the current language, else the other, else empty", () => {
  withStorage({}, () => {
    const { nameOf, setLang } = createI18n({ strings });
    const row = { name_en: "Squat", name_zh: "深蹲" };
    assert.equal(nameOf(row), "Squat");
    assert.equal(nameOf({ name_zh: "深蹲" }), "深蹲");
    assert.equal(nameOf({}), "");
    setLang("zh");
    assert.equal(nameOf(row), "深蹲");
    assert.equal(nameOf({ name_en: "Squat", name_zh: null }), "Squat");
  });
});

test("S3.8 a label is the current language, else English", () => {
  withStorage({ "hub.lang": "zh" }, () => {
    const { labelOf } = createI18n({ strings });
    assert.equal(labelOf({ label_en: "Food", label_zh: "食物" }), "食物");
    assert.equal(labelOf({ label_en: "Food", label_zh: null }), "Food");
  });
});

test("S3.9 a language chosen once is kept for every app", () => {
  withStorage({}, (saved) => {
    createI18n({ strings }).setLang("zh");
    assert.deepEqual(saved, [["hub.lang", "zh"]]);
    assert.equal(createI18n({ strings: { en: { title: "B" }, zh: { title: "乙" } } }).getLang(), "zh");
  });
});

test("S3.10 choosing the language already in use saves nothing", () => {
  withStorage({}, (saved) => {
    const i = createI18n({ strings });
    i.setLang("en");
    i.setLang("fr");
    assert.deepEqual(saved, []);
    assert.equal(i.getLang(), "en");
  });
});

// Hub ------------------------------------------------------------------------------------------
const tools = JSON.parse(readFileSync(new URL("../tools.json", import.meta.url), "utf8"));

test("S4.1 only the tools I have access to show", () => {
  const shown = visibleTools(tools, [{ app_id: "expenses" }, { app_id: "cycle" }, { app_id: "nutrition" }], null);
  assert.deepEqual(shown.map((t) => t.id), ["expenses", "cycle", "nutrition"]);
});

test("S4.2 a failed access check shows no tools", () => {
  assert.deepEqual(visibleTools(tools, null, { message: "boom" }), []);
  assert.deepEqual(visibleTools(tools, [{ app_id: "expenses" }], { message: "boom" }), []);
});

test("S4.3 every tool has an id, both names, an icon and a page that exist", () => {
  assert.equal(new Set(tools.map((t) => t.id)).size, tools.length);
  const root = new URL("../", import.meta.url);
  for (const t of tools) {
    assert.ok(t.id && t.name_en && t.name_zh, t.id);
    assert.ok(existsSync(new URL(t.icon.split("?")[0], root)), `${t.id} icon`);
    assert.ok(existsSync(new URL(`${t.path}index.html`, root)), `${t.id} page`);
  }
});

// Service worker: run the real sw.js against a fake `self` ------------------------------------------
const loadWorker = () => {
  const handlers = {};
  const calls = { shown: [], opened: [], navigated: [], closed: 0 };
  const self = {
    location: "https://lac.example/tools/",
    skipWaiting() {}, clients: { claim() {}, matchAll: async () => [], openWindow: async (u) => { calls.opened.push(u); } },
    registration: { showNotification: async (title, opts) => { calls.shown.push({ title, opts }); } },
    addEventListener: (type, fn) => { handlers[type] = fn; },
  };
  vm.runInNewContext(readFileSync(new URL("../sw.js", import.meta.url), "utf8"), { self, URL, JSON, importScripts() {} });
  return { handlers, calls, self };
};

test("S5.1 a notification for tools/expenses/ opens that page inside the hub", async () => {
  const { handlers, calls } = loadWorker();
  const waits = [];
  handlers.notificationclick({ notification: { close() { calls.closed++; }, data: { url: "tools/expenses/" } }, waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
  assert.deepEqual(calls.opened, ["https://lac.example/tools/tools/expenses/"]);
});

test("S5.2 another site, or no page, opens the hub", async () => {
  for (const url of ["https://evil.example/x", "", "//evil.example/"]) {
    const { handlers, calls } = loadWorker();
    const waits = [];
    handlers.notificationclick({ notification: { close() {}, data: { url } }, waitUntil: (p) => waits.push(p) });
    await Promise.all(waits);
    assert.deepEqual(calls.opened, ["https://lac.example/tools/"], url);
  }
});

test("S5.3 a push with no title or body still shows a notification titled Tools", async () => {
  const { handlers, calls } = loadWorker();
  const waits = [];
  handlers.push({ data: { json: () => { throw new Error("no payload"); } }, waitUntil: (p) => waits.push(p) });
  handlers.push({ data: { json: () => ({}) }, waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
  assert.equal(calls.shown.length, 2);
  for (const n of calls.shown) assert.deepEqual([n.title, n.opts.body], ["Tools", ""]);
});
