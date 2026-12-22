// What the service worker (sw.js) caches and serves. Plain functions with no worker, DOM or network code, so Node can
// test them. A classic script, because sw.js loads it with importScripts.
(() => {
  const PREFIX = "hub-";

  // The address a request is cached under, or null if the worker must leave the request alone.
  function cacheKey({ url, method }, root) {
    if (method !== "GET" || !url.startsWith(root)) return null;
    const key = url.split(/[?#]/)[0];
    return key.endsWith("/") ? `${key}index.html` : key;
  }

  // The server's answer, saved for later; the saved copy when the server cannot be reached.
  // load(request), match(key) and put(key, response) are passed in.
  async function networkFirst(key, request, { load, match, put }) {
    let response;
    try { response = await load(request); } catch (e) {
      const copy = await match(key).catch(() => undefined);
      if (copy !== undefined) return copy;
      throw e;
    }
    if (response.ok && !response.redirected) put(key, response.clone()).catch(() => {}); // full storage: serve anyway
    return response;
  }

  const staleCaches = (names, current) => names.filter((n) => n.startsWith(PREFIX) && n !== current);

  globalThis.swRules = { PREFIX, cacheKey, networkFirst, staleCaches };
})();
