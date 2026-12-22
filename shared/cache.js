// The device copy of server data: it is shown at once and then always refreshed. The server is the truth, so copies
// have no expiry and are safe to lose. No DOM and no database here: storage and loading are passed in.
//
//   await cache.cached("todo.data.tasks", loadTasks, showTasks);
//
// show() runs with the saved copy (if there is one), then again if the server's answer differs.
// Names start with the app id. After saving something, put() the new value or drop() the copies it made wrong.

const ROOT = "hub.cache.";
const PREFIX = `${ROOT}v2.`; // raise v2 when a saved shape changes

const keysUnder = (storage, prefix) =>
  Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter((k) => k.startsWith(prefix));

// Removes every user's copies (sign-out).
export function clearCache(storage) {
  try { keysUnder(storage, ROOT).forEach((k) => storage.removeItem(k)); } catch { /* storage unavailable: nothing saved */ }
}

// onStale(true) means something on screen could not be refreshed, or not yet after slowMs; onStale(false) that all of
// it has been.
export function createCache(storage, userId, onStale = () => {}, slowMs = 3000) {
  const prefix = `${PREFIX}${userId}.`;
  const stale = new Set();
  const changed = []; // [name or prefix, sequence number] of every put and drop, to spot answers that are too old
  let sequence = 0;

  const mark = (name, is) => { if (is) stale.add(name); else stale.delete(name); onStale(stale.size > 0); };
  // Marks a saved copy as old if the answer for it is slow. Returns how to stop waiting.
  const watch = (name) => { const timer = setTimeout(() => mark(name, true), slowMs); return () => clearTimeout(timer); };
  const touched = (name, since) => changed.some(([p, n]) => n > since && name.startsWith(p));

  function read(name) {
    try {
      const text = storage.getItem(prefix + name);
      return text === null ? undefined : JSON.parse(text);
    } catch { return undefined; }
  }
  function write(name, value) {
    const text = JSON.stringify(value);
    try { storage.setItem(prefix + name, text); } catch {
      clearCache(storage); // full: start again rather than keep an old copy
      try { storage.setItem(prefix + name, text); } catch { /* unavailable: work without a copy */ }
    }
  }
  function put(name, value) {
    changed.push([name, ++sequence]);
    write(name, value);
  }
  function drop(start) {
    changed.push([start, ++sequence]);
    try { keysUnder(storage, prefix + start).forEach((k) => storage.removeItem(k)); } catch { /* nothing saved */ }
  }

  async function cached(name, load, show = () => {}) {
    const copy = read(name);
    if (copy !== undefined) show(copy);
    const since = sequence;
    let fresh;
    const stop = copy === undefined ? () => {} : watch(name);
    try { fresh = await load().finally(stop); } catch (e) {
      if (copy === undefined) throw e;
      mark(name, true);
      return copy;
    }
    mark(name, false);
    if (touched(name, since)) { // saved meanwhile: this answer is older than what is on screen
      if (copy === undefined) show(fresh);
      return fresh;
    }
    write(name, fresh);
    if (copy === undefined || JSON.stringify(copy) !== JSON.stringify(fresh)) show(fresh);
    return fresh;
  }

  // Whether the user may use an app. A saved "yes" answers at once while the server is asked again; if it now says
  // no, the app's copies are removed and onRevoked() runs.
  async function access(app, load, onRevoked) {
    const name = `${app}.access`;
    const check = async () => {
      const allowed = await load();
      if (allowed) put(name, true); else drop(`${app}.`);
      mark(name, false);
      return allowed;
    };
    if (read(name) !== true) return check();
    check().finally(watch(name)).then((allowed) => { if (!allowed) onRevoked(); }, () => mark(name, true));
    return true;
  }

  return { read, put, drop, cached, access };
}
