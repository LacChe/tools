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
