// Run from the repo root: node --test
// Expected results come from the confirmed examples (IDs) in the user stories doc, not from the code.
// Each "device" is its own fake IndexedDB; the database is a small in-memory stand-in for Supabase.
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadKeys, clearKeys, setUpKeys, rewrapKeys } from "../shared/cycle-keys.js";

// Stand-ins ---------------------------------------------------------------------------------------
// mode: "ok" | "blocked" (open fails) | "hang" (open never answers). failPut: the next write fails.
const device = (mode = "ok") => {
  const store = new Map();
  const idb = {
    mode, failPut: false,
    open() {
      const req = {};
      if (idb.mode === "hang") return req;
      setTimeout(() => {
        if (idb.mode === "blocked") { req.error = new Error("storage is blocked"); req.onerror?.(); return; }
        req.result = {
          createObjectStore() {},
          close() {},
          transaction() {
            const tx = {};
            const settle = (req2, fail) => setTimeout(() => (fail ? ((tx.error = fail), tx.onerror?.()) : tx.oncomplete?.()), 0) && req2;
            tx.objectStore = () => ({
              get: (k) => settle({ result: store.get(k) }),
              put: (v, k) => {
                if (idb.failPut) { idb.failPut = false; return settle({}, new Error("storage is full")); }
                store.set(k, v);
                return settle({});
              },
              delete: (k) => { store.delete(k); return settle({}); },
            });
            return tx;
          },
        };
        req.onupgradeneeded?.();
        req.onsuccess?.();
      }, 0);
      return req;
    },
  };
  return idb;
};
const on = async (idb, fn) => {
  const before = globalThis.indexedDB;
  globalThis.indexedDB = idb;
  try { return await fn(); } finally { globalThis.indexedDB = before; }
};

const database = ({ access = true } = {}) => {
  const tables = { cycle_keys: [], hub_app_access: access ? [{ app_id: "cycle" }] : [] };
  const hooks = { beforeInsert: null }; // runs once, just before the next insert
  const from = (name) => {
    const st = { op: "select", filters: [], single: false, payload: null };
    const hits = () => tables[name].filter((r) => st.filters.every(([k, v]) => r[k] === v));
    const run = async () => {
      if (st.op === "insert") {
        if (hooks.beforeInsert) { const h = hooks.beforeInsert; hooks.beforeInsert = null; await h(); }
        if (tables[name].some((r) => r.user_id === st.payload.user_id)) return { data: null, error: { code: "23505", message: "duplicate key" } };
        tables[name].push({ ...st.payload });
        return { data: null, error: null };
      }
      if (st.op === "update") { const rows = hits(); rows.forEach((r) => Object.assign(r, st.payload)); return { data: rows.map((r) => ({ user_id: r.user_id })), error: null }; }
      const rows = hits().map((r) => ({ ...r }));
      return { data: st.single ? rows[0] ?? null : rows, error: null };
    };
    const q = {
      select: () => q,
      insert: (p) => { st.op = "insert"; st.payload = p; return q; },
      update: (p) => { st.op = "update"; st.payload = p; return q; },
      eq: (k, v) => { st.filters.push([k, v]); return q; },
      maybeSingle: () => { st.single = true; return q; },
      then: (ok, bad) => run().then(ok, bad),
    };
    return q;
  };
  return { sb: { from }, tables, hooks };
};

// Encrypt and read back with a device's entry key, as the cycle app does for entries.
const seal = async (keys, text) => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return { iv, data: await crypto.subtle.encrypt({ name: "AES-GCM", iv }, keys.entryKey, new TextEncoder().encode(text)) };
};
const unseal = async (keys, s) => new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: s.iv }, keys.entryKey, s.data));
const dayKey = async (keys, date) => Buffer.from(await crypto.subtle.sign("HMAC", keys.dayKey, new TextEncoder().encode(date))).toString("hex");

const A = "user-a";
const B = "user-b";
const signIn = (idb, sb, user, password) => on(idb, () => setUpKeys(sb, user, password));
const keysOn = (idb, user) => on(idb, () => loadKeys(user));

// K1 first sign-in -------------------------------------------------------------------------------
test("K1.1 a new user with access gets a locked key stored, and the keys on the device", async () => {
  const db = database();
  const phone = device();
  assert.equal(await signIn(phone, db.sb, A, "pw-one"), "ready");
  assert.equal(db.tables.cycle_keys.length, 1);
  assert.ok(await keysOn(phone, A));
});

test("K1.2 a user without cycle access gets no key and no keys on the device", async () => {
  const db = database({ access: false });
  const phone = device();
  assert.equal(await signIn(phone, db.sb, A, "pw-one"), "none");
  assert.equal(db.tables.cycle_keys.length, 0);
  assert.equal(await keysOn(phone, A), null);
});

test("K1.3 the stored row holds only the locked key: no password, no usable entry key", async () => {
  const db = database();
  const phone = device();
  await signIn(phone, db.sb, A, "correct horse battery");
  const [row] = db.tables.cycle_keys;
  assert.deepEqual(Object.keys(row).sort(), ["iterations", "password_salt", "password_wrapped", "user_id"]);
  assert.ok(!JSON.stringify(row).includes("correct horse battery"));
  // A wrong password cannot open it, so no keys come out of the row.
  const stranger = device();
  assert.equal(await signIn(stranger, db.sb, A, "wrong password"), "old-password");
  assert.equal(await keysOn(stranger, A), null);
});

test("K1.3 two users with the same password get different locked keys", async () => {
  const db = database();
  await signIn(device(), db.sb, A, "same password");
  await signIn(device(), db.sb, B, "same password");
  const [a, b] = db.tables.cycle_keys;
  assert.notEqual(a.password_salt, b.password_salt);
  assert.notEqual(a.password_wrapped, b.password_wrapped);
});

// K2 later sign-ins ------------------------------------------------------------------------------
test("K2.1 a second device with the right password opens and reads old entries", async () => {
  const db = database();
  const phone = device();
  const laptop = device();
  await signIn(phone, db.sb, A, "pw-one");
  const note = await seal(await keysOn(phone, A), "day 3: medium");
  assert.equal(await signIn(laptop, db.sb, A, "pw-one"), "ready");
  assert.equal(await unseal(await keysOn(laptop, A), note), "day 3: medium");
  assert.equal(await dayKey(await keysOn(laptop, A), "2026-03-01"), await dayKey(await keysOn(phone, A), "2026-03-01"));
});

test("K2.3 two devices signing in for the first time at once end up with the same key", async () => {
  const db = database();
  const phone = device();
  const laptop = device();
  // The phone's insert is held back until the laptop has finished, so the phone's insert collides.
  db.hooks.beforeInsert = () => signIn(laptop, db.sb, A, "pw-one");
  assert.equal(await signIn(phone, db.sb, A, "pw-one"), "ready");
  assert.equal(db.tables.cycle_keys.length, 1);
  const fromPhone = await seal(await keysOn(phone, A), "from phone");
  const fromLaptop = await seal(await keysOn(laptop, A), "from laptop");
  assert.equal(await unseal(await keysOn(laptop, A), fromPhone), "from phone");
  assert.equal(await unseal(await keysOn(phone, A), fromLaptop), "from laptop");
});

// K3 password change ----------------------------------------------------------------------------
test("K3.1 after a change the key opens with the new password, not the old, and data survives", async () => {
  const db = database();
  const phone = device();
  await signIn(phone, db.sb, A, "old-pw");
  const note = await seal(await keysOn(phone, A), "kept");
  assert.equal(await on(phone, () => rewrapKeys(db.sb, A, "old-pw", "new-pw")), true);
  const laptop = device();
  assert.equal(await signIn(laptop, db.sb, A, "new-pw"), "ready");
  assert.equal(await unseal(await keysOn(laptop, A), note), "kept");
  assert.equal(await signIn(device(), db.sb, A, "old-pw"), "old-password");
});

test("K3.2 a wrong old password changes nothing and says so", async () => {
  const db = database();
  const phone = device();
  await signIn(phone, db.sb, A, "old-pw");
  const before = { ...db.tables.cycle_keys[0] };
  assert.equal(await on(phone, () => rewrapKeys(db.sb, A, "not the old one", "new-pw")), false);
  assert.deepEqual(db.tables.cycle_keys[0], before);
  assert.equal(await signIn(device(), db.sb, A, "old-pw"), "ready");
});

test("K3.3 a change that stopped halfway finishes when tried again", async () => {
  const db = database();
  const phone = device();
  await signIn(phone, db.sb, A, "old-pw");
  const note = await seal(await keysOn(phone, A), "kept");
  // The database is updated, then saving on this device fails.
  phone.failPut = true;
  await assert.rejects(on(phone, () => rewrapKeys(db.sb, A, "old-pw", "new-pw")));
  assert.equal(await on(phone, () => rewrapKeys(db.sb, A, "old-pw", "new-pw")), true);
  assert.equal(await unseal(await keysOn(phone, A), note), "kept");
  assert.equal(await signIn(device(), db.sb, A, "new-pw"), "ready");
});

test("K3.4 a device signing in with a changed password asks for the previous one, then works", async () => {
  const db = database();
  const phone = device();
  await signIn(phone, db.sb, A, "old-pw");
  const note = await seal(await keysOn(phone, A), "kept");
  // The account password changed elsewhere; the locked key still uses the old one.
  const laptop = device();
  assert.equal(await signIn(laptop, db.sb, A, "new-pw"), "old-password");
  assert.equal(await on(laptop, () => rewrapKeys(db.sb, A, "old-pw", "new-pw")), true);
  assert.equal(await unseal(await keysOn(laptop, A), note), "kept");
});

// K4 sign-out and storage ------------------------------------------------------------------------
test("K4.1 signing out removes the keys from the device", async () => {
  const db = database();
  const phone = device();
  await signIn(phone, db.sb, A, "pw-one");
  await on(phone, () => clearKeys());
  assert.equal(await keysOn(phone, A), null);
});

test("K4.2 signing out never throws when storage is blocked", async () => {
  await on(device("blocked"), () => clearKeys());
});

test("K4.2 signing out never hangs when storage does not answer", async () => {
  const started = Date.now();
  await on(device("hang"), () => clearKeys());
  assert.ok(Date.now() - started < 3000);
});

test("K4.2 signing in with blocked storage reports an error instead of hanging", async () => {
  const db = database();
  await assert.rejects(signIn(device("blocked"), db.sb, A, "pw-one"));
});

test("K4.2 signing in with storage that does not answer reports an error after a few seconds", async () => {
  const db = database();
  const never = Symbol("hung");
  const result = await Promise.race([
    signIn(device("hang"), db.sb, A, "pw-one").then(() => "signed in", (e) => e.message),
    new Promise((resolve) => setTimeout(() => resolve(never), 8000)),
  ]);
  assert.notEqual(result, never);
  assert.match(result, /not responding/);
});

test("K4.3 one user's keys are not used for another user on the same device", async () => {
  const db = database();
  const phone = device();
  await signIn(phone, db.sb, A, "pw-a");
  assert.equal(await keysOn(phone, B), null);
  const noteA = await seal(await keysOn(phone, A), "a's entry");
  await signIn(phone, db.sb, B, "pw-b");
  assert.equal(await keysOn(phone, A), null);
  await assert.rejects(unseal(await keysOn(phone, B), noteA));
});
