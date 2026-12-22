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
