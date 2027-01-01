// What the service worker (sw.js) caches and serves. Plain functions with no worker, DOM or network code, so Node can
// test them. A classic script, because sw.js loads it with importScripts.
(() => {
  const PREFIX = "hub-";
  const SLOW_MS = 3000; // how long the server gets before a saved copy is used
  const SLOW_FOR_MS = 10000; // after that, how long other files do not wait either: a page asks for many in turn

  // The address a request is cached under, or null if the worker must leave the request alone.
  function cacheKey({ url, method }, root) {
    if (method !== "GET" || !url.startsWith(root)) return null;
    const key = url.split(/[?#]/)[0];
    return key.endsWith("/") ? `${key}index.html` : key;
  }

  // The server's answer, saved for later; the saved copy when the server cannot be reached or is slow. A late answer
  // is still saved, for next time. load(request), match(key) and put(key, response) are passed in. keep(promise) stops
  // the worker ending first. state remembers slowness between requests.
  // A font is the exception: it never changes under the same name, so a saved one is used without asking.
  async function networkFirst(key, request, { load, match, put, keep = () => {}, state = { slowUntil: 0 }, slowMs = SLOW_MS }) {
    const copy = () => match(key).catch(() => undefined);
    if (key.endsWith(".woff2")) {
      const font = await copy();
      if (font !== undefined) return font;
    }
    let saving;
    const fresh = load(request).then((response) => {
      // full storage: serve anyway
      if (response.ok && !response.redirected) saving = put(key, response.clone()).catch(() => {});
      return response;
    });
    keep(fresh.then(() => saving, () => {}));
    if (Date.now() < state.slowUntil) {
      const now = await copy();
      if (now !== undefined) return now;
    }
    let timer;
    try {
      const first = await Promise.race([fresh, new Promise((done) => { timer = setTimeout(done, slowMs, null); })]);
      if (first) return first;
    } catch (e) {
      const saved = await copy();
      if (saved !== undefined) return saved;
      throw e;
    } finally {
      clearTimeout(timer);
    }
    const saved = await copy();
    if (saved === undefined) return fresh;
    state.slowUntil = Date.now() + SLOW_FOR_MS;
    return saved;
  }

  // Where a file is kept: a chosen theme has a cache of its own, so an app update does not drop it (shared/theme-rules.js
  // saves it there). Everything else, the default theme included, is in the app's cache for this version.
  function cacheNameFor(key, root, current) {
    const theme = key.slice(root.length).match(/^themes\/(?!default\/)([a-z0-9-]+)\//);
    return theme ? `theme-${theme[1]}` : current;
  }

  const staleCaches = (names, current) => names.filter((n) => n.startsWith(PREFIX) && n !== current);

  globalThis.swRules = { PREFIX, cacheKey, cacheNameFor, networkFirst, staleCaches };
})();
