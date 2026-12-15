// Examples A1-A7, confirmed by the owner.
import test from "node:test";
import assert from "node:assert/strict";
import { createCache, clearCache } from "../shared/cache.js";

// A stand-in for localStorage.
function fakeStorage({ broken = false } = {}) {
  const map = new Map();
  const guard = () => { if (broken) throw new Error("storage blocked"); };
  return {
    getItem: (k) => { guard(); return map.has(k) ? map.get(k) : null; },
    setItem: (k, v) => { guard(); map.set(k, String(v)); },
    removeItem: (k) => { guard(); map.delete(k); },
    key: (i) => [...map.keys()][i] ?? null,
    get length() { return map.size; },
  };
}
// A request that answers when the test says so.
function request() {
  let answer, fail;
  const promise = new Promise((ok, no) => { answer = ok; fail = no; });
  return { load: () => promise, answer, fail };
}
const collect = () => { const shown = []; return { shown, show: (v) => shown.push(v) }; };

test("A1 the saved copy shows before the server answers", async () => {
  const cache = createCache(fakeStorage(), "a");
  cache.put("nutrition.goals", [1]);
  const { shown, show } = collect();
  const r = request();
  const done = cache.cached("nutrition.goals", r.load, show);
  assert.deepEqual(shown, [[1]]);
  r.answer([1]);
  await done;
  assert.deepEqual(shown, [[1]]); // nothing changed, so nothing is drawn twice
});

test("A2 a different server answer replaces the screen and the copy", async () => {
  const cache = createCache(fakeStorage(), "a");
  cache.put("x", [1]);
  const { shown, show } = collect();
  await cache.cached("x", async () => [2], show);
  assert.deepEqual(shown, [[1], [2]]);
  assert.deepEqual(cache.read("x"), [2]);
});

test("A3 with no network the copy stays and the screen is marked not up to date, until a refresh works", async () => {
  const marks = [];
  const cache = createCache(fakeStorage(), "a", (stale) => marks.push(stale));
  cache.put("x", [1]);
  const { shown, show } = collect();
  await cache.cached("x", async () => { throw new Error("offline"); }, show);
  assert.deepEqual(shown, [[1]]);
  assert.equal(marks.at(-1), true);
  await cache.cached("x", async () => [1], show);
  assert.equal(marks.at(-1), false);
});

test("A3 with no copy the failure is reported", async () => {
  const cache = createCache(fakeStorage(), "a");
  await assert.rejects(cache.cached("x", async () => { throw new Error("offline"); }, () => {}), /offline/);
});

test("A4 after sign-out another user sees none of the first user's data", () => {
  const storage = fakeStorage();
  storage.setItem("hub.lang", "zh");
  createCache(storage, "a").put("x", "secret");
  assert.equal(createCache(storage, "b").read("x"), undefined);
  clearCache(storage);
  assert.equal(createCache(storage, "a").read("x"), undefined);
  assert.equal(storage.getItem("hub.lang"), "zh");
});

test("A5 with storage full or blocked, data loads from the server", async () => {
  const cache = createCache(fakeStorage({ broken: true }), "a");
  const { shown, show } = collect();
  cache.put("x", [1]);
  assert.equal(await cache.cached("x", async () => [2], show).then((v) => v[0]), 2);
  assert.deepEqual(shown, [[2]]);
});

test("A6 an answer to a fetch started before a save does not overwrite it", async () => {
  const cache = createCache(fakeStorage(), "a");
  cache.put("x", "old");
  const { shown, show } = collect();
  const r = request();
  const done = cache.cached("x", r.load, show);
  cache.put("x", "saved");
  r.answer("older answer");
  await done;
  assert.equal(cache.read("x"), "saved");
  assert.deepEqual(shown, ["old"]);
});

test("A6 the same after the copy is dropped", async () => {
  const cache = createCache(fakeStorage(), "a");
  cache.put("app.data.x", "old");
  const r = request();
  const done = cache.cached("app.data.x", r.load, () => {});
  cache.drop("app.data.");
  r.answer("older answer");
  await done;
  assert.equal(cache.read("app.data.x"), undefined);
});

test("A7 when the server withdraws access, the app's data is removed and the page is told", async () => {
  const cache = createCache(fakeStorage(), "a");
  assert.equal(await cache.access("todo", async () => true, () => assert.fail()), true);
  cache.put("todo.data.tasks", [1]);
  const r = request();
  let revoked;
  const told = new Promise((ok) => { revoked = ok; });
  assert.equal(await cache.access("todo", r.load, revoked), true); // the saved answer, at once
  r.answer(false);
  await told;
  assert.equal(cache.read("todo.data.tasks"), undefined);
  assert.equal(await cache.access("todo", async () => false, () => {}), false); // now shows "no access"
});
