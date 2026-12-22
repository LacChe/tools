// Cycle entries: encrypted on this device, kept in memory by date. The server only ever sees
// user_id, day_key (an HMAC of the date), iv, ciphertext and updated_at. The device copy and the save queue hold the
// same encrypted rows. No page code here, so Node can test it.

import { check } from "../../shared/db.js";
import { toB64, fromB64 } from "../../shared/base64.js";
const PAGE = 1000; // Supabase's default row limit per request

const enc = new TextEncoder();

// Every row the server has for this user.
export async function fetchRows(sb) {
  const all = [];
  for (let from = 0; ; from += PAGE) {
    const rows = check(await sb.from("cycle_entries").select("day_key, iv, ciphertext, updated_at").order("day_key").range(from, from + PAGE - 1));
    all.push(...rows);
    if (rows.length < PAGE) return all;
  }
}

// The rows with the unsent changes made. Applying a change twice changes nothing.
export function applyChanges(rows, changes) {
  let out = rows;
  for (const c of changes) {
    if (c.app !== "cycle") continue;
    out = out.filter((r) => r.day_key !== c.match.day_key);
    if (c.values) {
      const { day_key, iv, ciphertext, updated_at } = c.values;
      out = [...out, { day_key, iv, ciphertext, updated_at }];
    }
  }
  return out;
}

// save(change) queues a change; label(date) and conflict are the words for the not-saved list.
export function createStore({ userId, entryKey, dayKey }, { save: queue, label, conflict }) {
  const entries = new Map(); // date -> entry (the plaintext object, unknown fields included)
  const versions = new Map(); // date -> updated_at of the row shown
  const unreadable = new Set(); // day_keys whose row did not decrypt: never written over

  const keyOf = async (date) => toB64(await crypto.subtle.sign("HMAC", dayKey, enc.encode(date)));
  // Ties a ciphertext to its owner and day, so rows cannot be swapped around.
  const bound = (dk) => enc.encode(`${userId}|${dk}`);

  let chain = Promise.resolve();
  // Replaces what is shown with these rows. Resolves to how many could not be read.
  function show(rows) {
    const run = async () => {
      const read = [], bad = [];
      for (const row of rows) {
        try {
          const plain = await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: fromB64(row.iv), additionalData: bound(row.day_key) }, entryKey, fromB64(row.ciphertext));
          read.push([JSON.parse(new TextDecoder().decode(plain)), row.updated_at]);
        } catch {
          bad.push(row.day_key);
        }
      }
      entries.clear();
      versions.clear();
      unreadable.clear();
      for (const [entry, updated_at] of read) { entries.set(entry.date, entry); versions.set(entry.date, updated_at); }
      for (const dk of bad) unreadable.add(dk);
      return bad.length;
    };
    return (chain = chain.then(run, run));
  }

  // seen is the version the person was looking at (null: no entry). The server takes the change only if the day is
  // still at that version.
  function send(date, dk, seen, values) {
    queue({
      app: "cycle", op: "guarded", table: "cycle_entries", onConflict: "user_id,day_key", match: { day_key: dk },
      base: seen, values, conflict, label: label(date),
      makes: values ? [`${dk}@${values.updated_at}`] : [], needs: seen ? [`${dk}@${seen}`] : [],
    });
  }

  async function save(date, fields, seen) {
    const dk = await keyOf(date);
    if (unreadable.has(dk)) throw new Error("unreadable");
    const entry = { ...entries.get(date), v: 1, date, ...fields }; // keeps fields this version does not know
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: bound(dk) }, entryKey, enc.encode(JSON.stringify(entry)));
    // Always later than the version it replaces, so two quick saves never share one.
    const updated_at = new Date(Math.max(Date.now(), seen ? Date.parse(seen) + 1 : 0)).toISOString();
    entries.set(date, entry);
    versions.set(date, updated_at);
    send(date, dk, seen, { user_id: userId, day_key: dk, iv: toB64(iv), ciphertext: toB64(sealed), updated_at });
  }

  async function remove(date, seen) {
    const dk = await keyOf(date);
    entries.delete(date);
    versions.delete(date);
    send(date, dk, seen, null);
  }

  return {
    entries,
    show,
    save,
    remove,
    version: (date) => versions.get(date) ?? null,
    isUnreadable: async (date) => unreadable.has(await keyOf(date)),
  };
}
