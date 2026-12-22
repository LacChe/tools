// Cycle entries saved through the queue (tools/cycle/store.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createStore, applyChanges } from "../tools/cycle/store.js";

const entryKey = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
const dayKey = await crypto.subtle.generateKey({ name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
const device = () => {
  const queue = [];
  const store = createStore({ userId: "u1", entryKey, dayKey }, { save: (c) => queue.push(c), label: (d) => d, conflict: "changed" });
  return { store, queue };
};
const day = "2026-03-01";

test("C5.1 a save shows at once and queues nothing readable", async () => {
  const { store, queue } = device();
  await store.save(day, { flow: "heavy", pain: null, note: "private words" }, null);
  assert.equal(store.entries.get(day).flow, "heavy");
  assert.equal(queue.length, 1);
  assert.equal(queue[0].base, null);
  assert.doesNotMatch(JSON.stringify(queue[0]), /heavy|private words/);
});

test("C5.2 the queued change applied to the saved rows reads back, and twice changes nothing", async () => {
  const a = device();
  await a.store.save(day, { flow: "light" }, null);
  const rows = applyChanges([], a.queue);
  assert.deepEqual(applyChanges(rows, a.queue), rows);
  const b = device();
  await b.store.show(rows);
  assert.equal(b.store.entries.get(day).flow, "light");
});

test("C5.3 a second change before the first is sent builds on it and fails with it", async () => {
  const { store, queue } = device();
  await store.save(day, { flow: "light" }, null);
  await store.save(day, { flow: "medium" }, store.version(day));
  assert.equal(queue[1].base, queue[0].values.updated_at);
  assert.deepEqual(queue[1].needs, queue[0].makes);
});

test("C5.4 the change is based on what the form showed, not on what arrived since", async () => {
  const other = device();
  await other.store.save(day, { flow: "heavy" }, null);
  const { store, queue } = device();
  await store.show(applyChanges([], other.queue));
  await store.save(day, { flow: "light" }, null); // the form was opened before that row arrived
  assert.equal(queue[0].base, null);
});

test("C5.5 clearing a day queues a delete of the version seen", async () => {
  const { store, queue } = device();
  await store.save(day, { flow: "light" }, null);
  const seen = store.version(day);
  await store.remove(day, seen);
  assert.equal(store.entries.has(day), false);
  assert.deepEqual([queue[1].values, queue[1].base], [null, seen]);
  assert.deepEqual(applyChanges([], queue), []);
});

test("C5.6 a day that cannot be read is never written over", async () => {
  const a = device();
  await a.store.save(day, { flow: "light" }, null);
  const b = device();
  await b.store.show(applyChanges([], a.queue).map((r) => ({ ...r, ciphertext: "AAAA" })));
  await assert.rejects(b.store.save(day, { flow: "heavy" }, null), /unreadable/);
  assert.equal(b.queue.length, 0);
});
