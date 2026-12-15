// The save queue: a change shows at once, is kept on this device, then sent in order. No DOM and no database here:
// storage, sending and the lock are passed in.
//
// A change is plain data, so any page can send it:
//   { app, op: "insert" | "update" | "delete" | "upsert", table, values, match, onConflict }
//   { app, op: "rpc", fn, args }
// makes: the client_ids this change creates. needs: client_ids it refers to. If a create is rejected, the changes
// that need it fail with it. Every change must be safe to send twice (see CONVENTIONS.md).

const ROOT = "hub.outbox.";
const PREFIX = `${ROOT}v1.`;

const readFrom = (storage, key) => {
  try {
    const saved = JSON.parse(storage.getItem(key));
    return { queue: saved?.queue ?? [], failed: saved?.failed ?? [] };
  } catch { return { queue: [], failed: [] }; }
};

// How many changes of this user the server does not have (sign-out warns about them).
export const unsent = (storage, userId) => {
  const { queue, failed } = readFrom(storage, PREFIX + userId);
  return queue.length + failed.length;
};

export function clearOutboxes(storage) {
  try {
    Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k) => k.startsWith(ROOT))
      .forEach((k) => storage.removeItem(k));
  } catch { /* storage unavailable: nothing saved */ }
}

// Splits changes into those that are `first` or depend on it (through makes / needs), and the rest.
const family = (changes, first) => {
  const made = new Set([first.makes ?? []].flat());
  const group = [], rest = [];
  for (const c of changes) {
    if (c.id !== first.id && !(c.needs ?? []).some((id) => made.has(id))) { rest.push(c); continue; }
    group.push(c);
    [c.makes ?? []].flat().forEach((id) => made.add(id));
  }
  return [group, rest];
};

// send(change) resolves to { ok: true }, or { retry, message }. lock(job) must run one job at a time across tabs.
// onSent(change) runs after the server has a change; onChange() whenever the lists change.
export function createOutbox({ storage, userId, send, lock, onSent = () => {}, onChange = () => {} }) {
  const key = PREFIX + userId;
  let memory = null; // used when storage does not work
  const read = () => memory ?? readFrom(storage, key);
  const write = (state) => {
    try {
      storage.setItem(key, JSON.stringify(state));
      memory = null;
    } catch { memory = state; }
    onChange();
  };
  let chain = Promise.resolve();
  const run = lock ?? ((job) => (chain = chain.then(job, job)));

  async function drain() {
    for (;;) {
      const change = read().queue[0];
      if (!change) return;
      let answer;
      try { answer = await send(change); } catch (e) { answer = { retry: true, message: e.message }; }
      const state = read(); // other changes may have been added meanwhile
      if (answer.ok) {
        write({ ...state, queue: state.queue.filter((c) => c.id !== change.id) });
        onSent(change);
      } else if (answer.retry) return;
      else {
        const [group, rest] = family(state.queue, change);
        write({ queue: rest, failed: [...state.failed, ...group.map((c) => ({ ...c, error: answer.message }))] });
      }
    }
  }

  return {
    pending: () => read().queue,
    failed: () => read().failed,
    add(change) {
      const state = read();
      const saved = { ...change, id: crypto.randomUUID() };
      write({ ...state, queue: [...state.queue, saved] });
      return saved;
    },
    flush: () => run(drain),
    retry(id) {
      const state = read();
      const first = state.failed.find((c) => c.id === id);
      if (!first) return;
      const [group, rest] = family(state.failed, first);
      write({ queue: [...state.queue, ...group.map(({ error, ...c }) => c)], failed: rest });
    },
    discard(id) {
      const state = read();
      const first = state.failed.find((c) => c.id === id);
      if (first) write({ ...state, failed: family(state.failed, first)[1] });
    },
  };
}

// Rows of `table` as they will be once the unsent changes are saved. Applying a change twice changes nothing, so it
// is safe on rows that already include it. Tools handle their own rpc changes.
export function overlay(rows, changes, table) {
  let out = rows;
  for (const c of changes) {
    if (c.table !== table) continue;
    const same = (keys, values) => (row) => keys.every((k) => row[k] === values[k]);
    if (c.op === "insert") {
      if (!out.some((r) => r.client_id === c.values.client_id)) out = [...out, { ...c.values }];
    } else if (c.op === "upsert") {
      const hit = same(c.onConflict.split(",").filter((k) => k in c.values), c.values);
      out = out.some(hit) ? out.map((r) => (hit(r) ? { ...r, ...c.values } : r)) : [...out, { ...c.values }];
    } else {
      const hit = same(Object.keys(c.match), c.match);
      out = c.op === "delete" ? out.filter((r) => !hit(r)) : out.map((r) => (hit(r) ? { ...r, ...c.values } : r));
    }
  }
  return out;
}
