// A write that only happens if the row is still as this device last saw it (shared/guarded.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { sendGuarded } from "../shared/guarded.js";

// A one-row table with the few Supabase query calls the module uses.
function fakeTable(row, fail) {
  const db = { row };
  const hits = (match) => db.row && Object.entries(match).every(([k, v]) => db.row[k] === v);
  const done = (data) => Promise.resolve(fail ? { data: null, error: { message: "down" }, status: fail } : { data, error: null, status: 200 });
  db.table = () => ({
    upsert: (values) => ({ select: () => { if (fail || db.row) return done([]); db.row = { ...values }; return done([values]); } }),
    update: (values) => ({ match: (m) => ({ select: () => { if (fail || !hits(m)) return done([]); db.row = { ...db.row, ...values }; return done([db.row]); } }) }),
    delete: () => ({ match: (m) => ({ select: () => { if (fail || !hits(m)) return done([]); const old = db.row; db.row = null; return done([old]); } }) }),
    select: () => ({ match: (m) => ({ maybeSingle: () => done(hits(m) ? db.row : null) }) }),
  });
  return db;
}
const at = (n) => `2026-01-0${n}T00:00:00.000Z`;
const row = (n, body) => ({ day_key: "d", updated_at: at(n), body });
const change = (base, values) => ({ match: { day_key: "d" }, onConflict: "day_key", base, values, conflict: "changed elsewhere" });
const send = (db, c) => sendGuarded(db.table, c);

test("G1.1 a new row is written when the server has none", async () => {
  const db = fakeTable(null);
  assert.equal((await send(db, change(null, row(2, "new")))).error, null);
  assert.equal(db.row.body, "new");
});

test("G1.2 a new row never replaces one the server already has", async () => {
  const db = fakeTable(row(1, "theirs"));
  const answer = await send(db, change(null, row(2, "mine")));
  assert.deepEqual([answer.error.message, answer.status, db.row.body], ["changed elsewhere", 409, "theirs"]);
});

test("G1.3 an edit is written when the row has not changed", async () => {
  const db = fakeTable(row(1, "old"));
  assert.equal((await send(db, change(at(1), row(2, "mine")))).error, null);
  assert.equal(db.row.body, "mine");
});

test("G1.4 an edit of a row changed or removed elsewhere writes nothing", async () => {
  for (const server of [row(3, "theirs"), null]) {
    const db = fakeTable(server);
    assert.equal((await send(db, change(at(1), row(2, "mine")))).status, 409);
    assert.deepEqual(db.row, server);
  }
});

test("G1.5 a write sent twice counts as saved", async () => {
  for (const base of [null, at(1)]) {
    const db = fakeTable(row(2, "mine"));
    assert.equal((await send(db, change(base, row(2, "mine")))).error, null);
  }
});

test("G1.6 a delete removes only the row this device saw", async () => {
  const same = fakeTable(row(1, "x"));
  assert.equal((await send(same, change(at(1), null))).error, null);
  assert.equal(same.row, null);
  assert.equal((await send(same, change(at(1), null))).error, null, "sent twice");
  const newer = fakeTable(row(3, "theirs"));
  assert.equal((await send(newer, change(at(1), null))).status, 409);
  assert.equal(newer.row.body, "theirs");
});

test("G1.7 a server or network failure is passed on, so the queue retries", async () => {
  for (const status of [0, 500]) {
    for (const c of [change(null, row(2, "a")), change(at(1), row(2, "a")), change(at(1), null)]) {
      const answer = await send(fakeTable(row(1, "x"), status || 503), c);
      assert.equal(answer.status, status || 503);
      assert.equal(answer.error.message, "down");
    }
  }
});

test("G1.8 a delete with no saved version deletes nothing", async () => {
  const there = fakeTable(row(1, "theirs"));
  assert.equal((await send(there, change(null, null))).status, 409);
  assert.equal(there.row.body, "theirs");
  assert.equal((await send(fakeTable(null), change(null, null))).error, null);
});
