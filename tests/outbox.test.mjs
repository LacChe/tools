// Examples Q1-Q7, Q11, Q12 and Q14, confirmed by the owner.
import test from "node:test";
import assert from "node:assert/strict";
import { createOutbox, overlay, clearOutboxes, unsent } from "../shared/outbox.js";

function fakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k), key: (i) => [...map.keys()][i] ?? null, get length() { return map.size; },
  };
}
// A server that saves by client id, as the unique column does. `mode` decides how it answers.
function fakeServer() {
  const s = { mode: "ok", rows: new Map(), calls: [] };
  s.send = async (c) => {
    s.calls.push(c.id);
    if (s.mode === "offline") return { retry: true, message: "offline" };
    if (s.mode === "reject" && c.values?.title === "bad") return { retry: false, message: "400 bad title" };
    if (c.op === "insert") { if (!s.rows.has(c.values.client_id)) s.rows.set(c.values.client_id, { ...c.values }); }
    else if (c.op === "update") Object.assign(s.rows.get(c.match.client_id), c.values);
    if (s.mode === "lostReply") { s.mode = "ok"; return { retry: true, message: "reply lost" }; }
    return { ok: true };
  };
  return s;
}
const insert = (id, title) => ({ app: "todo", table: "todo_tasks", op: "insert", values: { client_id: id, title, done: false }, makes: id });
const tick = (id) => ({ app: "todo", table: "todo_tasks", op: "update", values: { done: true }, match: { client_id: id }, needs: [id] });
const make = (storage, server, lock) => createOutbox({ storage, userId: "u", send: server.send, lock });

test("Q1 a task added offline is still there after closing the page, and is saved online", async () => {
  const storage = fakeStorage(), server = fakeServer();
  server.mode = "offline";
  const first = make(storage, server);
  first.add(insert("a", "milk"));
  await first.flush();
  const reopened = make(storage, server);
  assert.deepEqual(overlay([], reopened.pending(), "todo_tasks").map((r) => r.title), ["milk"]);
  server.mode = "ok";
  await reopened.flush();
  assert.equal(server.rows.get("a").title, "milk");
  assert.deepEqual(reopened.pending(), []);
});

test("Q2 one queued task is saved once when the network returns", async () => {
  const server = fakeServer();
  server.mode = "offline";
  const box = make(fakeStorage(), server);
  box.add(insert("a", "milk"));
  await box.flush();
  server.mode = "ok";
  await Promise.all([box.flush(), box.flush(), box.flush()]);
  assert.equal(server.rows.size, 1);
  assert.equal(box.pending().length, 0);
});

test("Q3 a lost reply leads to no duplicate", async () => {
  const server = fakeServer();
  server.mode = "lostReply";
  const box = make(fakeStorage(), server);
  box.add(insert("a", "milk"));
  await box.flush();
  await box.flush();
  assert.equal(server.rows.size, 1);
  assert.equal(box.pending().length, 0);
});

test("Q4 a task ticked before it was saved arrives ticked", async () => {
  const server = fakeServer();
  server.mode = "offline";
  const box = make(fakeStorage(), server);
  box.add(insert("a", "milk"));
  box.add(tick("a"));
  await box.flush();
  server.mode = "ok";
  await box.flush();
  assert.equal(server.rows.get("a").done, true);
});

test("Q5 a rejected change moves to the failed list with its error; later changes still go", async () => {
  const server = fakeServer();
  server.mode = "reject";
  const box = make(fakeStorage(), server);
  box.add(insert("a", "bad"));
  box.add(insert("b", "milk"));
  await box.flush();
  assert.deepEqual(box.failed().map((c) => c.error), ["400 bad title"]);
  assert.ok(server.rows.has("b"));
  assert.equal(box.pending().length, 0);
});

test("Q6 unsent and failed changes are counted so sign-out can warn, and removed after it", async () => {
  const storage = fakeStorage(), server = fakeServer();
  server.mode = "offline";
  const box = make(storage, server);
  box.add(insert("a", "milk"));
  await box.flush();
  assert.equal(unsent(storage, "u"), 1);
  clearOutboxes(storage);
  assert.equal(unsent(storage, "u"), 0);
});

test("Q7 two tabs sending at once send each change once", async () => {
  const storage = fakeStorage(), server = fakeServer();
  let chain = Promise.resolve(); // the browser lock both tabs share
  const lock = (job) => (chain = chain.then(job, job));
  server.mode = "offline";
  const one = make(storage, server, lock), two = make(storage, server, lock);
  one.add(insert("a", "milk"));
  two.add(insert("b", "eggs"));
  await Promise.all([one.flush(), two.flush()]);
  server.mode = "ok";
  server.calls.length = 0;
  await Promise.all([one.flush(), two.flush()]);
  assert.equal(server.calls.length, 2);
  assert.equal(server.rows.size, 2);
});

test("Q11 an unsent entry stays in the day's rows after a refresh", () => {
  const server = [{ client_id: "old", protein: 10 }];
  const waiting = [{ table: "nutrition_entries", op: "insert", values: { client_id: "new", protein: 5 } }];
  const rows = overlay(server, waiting, "nutrition_entries");
  assert.equal(rows.reduce((n, r) => n + r.protein, 0), 15);
  // and is not counted twice once the server has it
  assert.equal(overlay(rows, waiting, "nutrition_entries").length, 2);
});

test("Q12 a resent expense add is included once", async () => {
  // The database records each change id (expenses_add_entry_once); the queue must resend the same id.
  const applied = new Set();
  let total = 0, lose = true;
  const send = async (c) => {
    if (!applied.has(c.args.p_client_id)) { applied.add(c.args.p_client_id); total += c.args.p_amount; }
    if (lose) { lose = false; return { retry: true }; }
    return { ok: true };
  };
  const box = createOutbox({ storage: fakeStorage(), userId: "u", send });
  box.add({ app: "expenses", op: "rpc", fn: "expenses_add_entry_once", args: { p_client_id: "x", p_amount: 12 } });
  await box.flush();
  await box.flush();
  assert.equal(total, 12);
});

test("Q14 changes that depend on a rejected create move to the failed list too", async () => {
  const server = fakeServer();
  server.mode = "reject";
  const box = make(fakeStorage(), server);
  box.add(insert("a", "bad"));
  box.add(tick("a"));
  await box.flush();
  assert.equal(box.failed().length, 2);
  assert.equal(server.calls.length, 1);
  // Retrying puts both back in order; discarding removes both.
  server.mode = "offline";
  box.retry(box.failed()[0].id);
  await box.flush();
  assert.equal(box.pending().length, 2);
  server.mode = "reject";
  await box.flush();
  box.discard(box.failed()[0].id);
  assert.equal(box.failed().length, 0);
});
