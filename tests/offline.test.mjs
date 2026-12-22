// Opening offline: the sign-in rules (O1.x) and what the service worker serves (O2.x).
import { test } from "node:test";
import assert from "node:assert/strict";
import { isNetworkError, savedSession, sessionToUse } from "../shared/session-rules.js";

const saved = { access_token: "a", refresh_token: "r", expires_at: 1, user: { id: "u1" } };
const text = JSON.stringify(saved);
const offline = { name: "AuthRetryableFetchError" };
const answer = (session, error = null) => ({ data: { session }, error });

test("O1.1 offline with a saved sign-in, the page continues with it", () => {
  assert.deepEqual(sessionToUse(answer(null, offline), text), saved);
});

test("O1.2 a refused refresh token goes to login", () => {
  assert.equal(sessionToUse(answer(null, { name: "AuthApiError", status: 400 }), text), null);
  assert.equal(sessionToUse(answer(null), text), null);
});

test("O1.3 offline with no saved sign-in goes to login", () => {
  assert.equal(sessionToUse(answer(null, offline), null), null);
});

test("O1.4 a damaged or incomplete saved sign-in is not used", () => {
  for (const bad of [null, "", "{", "null", "5", JSON.stringify({ refresh_token: "r" }), JSON.stringify({ user: { id: "u1" } }),
    JSON.stringify({ refresh_token: "r", user: {} })]) {
    assert.equal(savedSession(bad), null, String(bad));
  }
});

test("O1.5 only AuthRetryableFetchError is a network error", () => {
  assert.equal(isNetworkError(offline), true);
  for (const e of [{ name: "AuthApiError" }, new Error("x"), {}, null, undefined]) assert.equal(isNetworkError(e), false);
});

test("O1.6 with no answer yet (offline or very slow), the page continues with the saved sign-in", () => {
  assert.deepEqual(sessionToUse(null, text), saved);
  assert.equal(sessionToUse(null, null), null);
});

// Service worker rules -----------------------------------------------------------------------------
await import("../sw-rules.js");
const { cacheKey, networkFirst, staleCaches } = globalThis.swRules;
const ROOT = "https://lac.example/tools/";
const get = (path, method = "GET") => cacheKey({ url: new URL(path, ROOT).href, method }, ROOT);

// A cache as a Map, and a network that answers or fails.
const fakes = (load) => {
  const saved = new Map([[`${ROOT}base.css`, "cached"]]);
  return { saved, io: { load, match: async (k) => saved.get(k), put: async (k, v) => { saved.set(k, v); } } };
};
const down = async () => { throw new TypeError("offline"); };

test("O2.1 any ?v=N of a cached file is answered from the one copy", async () => {
  const { io } = fakes(down);
  for (const path of ["base.css?v=29", "base.css?v=30"]) assert.equal(await networkFirst(get(path), {}, io), "cached", path);
});

test("O2.2 a folder address means its index.html", () => {
  assert.equal(get("tools/todo/"), `${ROOT}tools/todo/index.html`);
  assert.equal(get(""), `${ROOT}index.html`);
  assert.equal(get("tools/todo/#templates"), `${ROOT}tools/todo/index.html`);
});

test("O2.3 with a network, the network copy is returned and cached", async () => {
  const fresh = { ok: true, redirected: false, clone() { return "copy"; } };
  const { saved, io } = fakes(async () => fresh);
  assert.equal(await networkFirst(get("base.css?v=30"), {}, io), fresh);
  assert.equal(saved.get(`${ROOT}base.css`), "copy");
});

test("O2.3 an error page or a redirect is returned but never cached", async () => {
  for (const answer of [{ ok: false, redirected: false }, { ok: true, redirected: true }]) {
    const { saved, io } = fakes(async () => answer);
    assert.equal(await networkFirst(get("base.css"), {}, io), answer);
    assert.equal(saved.get(`${ROOT}base.css`), "cached");
  }
});

test("O2.3 with no network and no copy, the request fails as before", async () => {
  await assert.rejects(networkFirst(get("nothing.js"), {}, fakes(down).io), /offline/);
});

test("O2.4 a POST or another origin is not handled", () => {
  assert.equal(get("index.html", "POST"), null);
  for (const url of ["https://x.supabase.co/rest/v1/todo_tasks", "https://cdn.jsdelivr.net/npm/a", "https://lac.example/other/"]) {
    assert.equal(get(url), null, url);
  }
});

test("O2.5 only older hub caches are deleted", () => {
  assert.deepEqual(staleCaches(["hub-abc", "hub-def", "other"], "hub-def"), ["hub-abc"]);
});

// Precache list ------------------------------------------------------------------------------------
const { servedFiles, contentHash } = await import("../scripts/precache-list.mjs");

test("O2.6 the list has every served file and nothing else", () => {
  const served = ["auth.js", "index.html", "package.json", "shared/vendor/supabase.js", "sw.js", "tools/todo/index.html"];
  const not = [".github/workflows/tests.yml", ".gitignore", "tests/a.test.mjs", "docs/network.md", "db/schema.sql",
    "android/app/x.kt", "scripts/precache-list.mjs", "README.md", "tools/todo/notes.md", "sw-files.js"];
  assert.deepEqual(servedFiles([...not, ...served].reverse()), served);
});

test("O2.8 the hash ignores order and changes with any byte", () => {
  const a = [["a.js", "1"], ["b.js", "2"]];
  assert.equal(contentHash(a), contentHash([...a].reverse()));
  assert.notEqual(contentHash(a), contentHash([["a.js", "1"], ["b.js", "3"]]));
  assert.notEqual(contentHash(a), contentHash([["a.js", "1"], ["c.js", "2"]]));
});

// Slow connections ---------------------------------------------------------------------------------
const soon = () => new Promise((r) => setTimeout(r, 30));
const response = (body) => ({ ok: true, redirected: false, body, clone() { return body; } });
// A network that answers only when told to, and a worker that gives up after 5 ms.
const slowNet = () => {
  let answer;
  const { saved, io } = fakes(() => new Promise((r) => { answer = r; }));
  const kept = [];
  return { saved, kept, answer: (body) => answer(response(body)), io: { ...io, slowMs: 5, state: { slowUntil: 0 }, keep: (p) => kept.push(p) } };
};

test("O2.9 a slow file is answered from the copy, and the late answer is saved", async () => {
  const net = slowNet();
  assert.equal(await networkFirst(get("base.css"), {}, net.io), "cached");
  net.answer("new");
  await Promise.all(net.kept);
  assert.equal(net.saved.get(`${ROOT}base.css`), "new");
});

test("O2.10 a slow file with no copy is waited for", async () => {
  const net = slowNet();
  const waiting = networkFirst(get("nothing.js"), {}, net.io);
  await soon();
  net.answer("late");
  assert.equal((await waiting).body, "late");
});

test("O2.11 after one slow file, the next is answered from its copy at once", async () => {
  const net = slowNet();
  await networkFirst(get("base.css"), {}, net.io);
  net.saved.set(`${ROOT}auth.js`, "auth copy");
  assert.equal(await networkFirst(get("auth.js"), {}, { ...net.io, slowMs: 60000 }), "auth copy");
});

// The bar that says what is on screen could not be refreshed yet.
const { createCache } = await import("../shared/cache.js");
const slowRead = () => {
  const items = new Map([["hub.cache.v2.u.todo.x", JSON.stringify("old")]]);
  const storage = { getItem: (k) => items.get(k) ?? null, setItem: (k, v) => items.set(k, v) };
  const bar = [], shown = [];
  let answer;
  const cache = createCache(storage, "u", (on) => bar.push(on), 5);
  const done = cache.cached("todo.x", () => new Promise((r) => { answer = r; }), (v) => shown.push(v));
  return { bar, shown, done, answer: (v) => answer(v) };
};

test("O3.1 a slow read shows the copy and the bar, then updates when the answer comes", async () => {
  const read = slowRead();
  assert.deepEqual(read.shown, ["old"]);
  await soon();
  assert.deepEqual(read.bar, [true]);
  read.answer("new");
  await read.done;
  assert.deepEqual([read.bar, read.shown], [[true, false], ["old", "new"]]);
});

test("O3.2 a quick answer never shows the bar", async () => {
  const read = slowRead();
  read.answer("new");
  await read.done;
  await soon();
  assert.ok(!read.bar.includes(true));
});
