// Service worker for the hub and every tool. It keeps a copy of the app's files so pages open offline, shows a
// notification when a push arrives, and opens the right page when it is tapped. The network is tried first (fonts excepted), with a
// saved copy used if it fails or is slow, so the ?v=N versioning in CONVENTIONS.md keeps working. It only connects events to sw-rules.js.
// Requests to other origins (Supabase) are never touched.
//
// Push payload (JSON): { "title": "...", "body": "...", "url": "tools/expenses/" }, where url is relative to the hub root.

const ROOT = new URL("./", self.location).href;

importScripts("sw-rules.js", "sw-files.js");
const cacheName = () => `${self.swRules.PREFIX}${self.PRECACHE.version}`;

// All or nothing: a half-filled cache is never used. "reload" skips the browser's own, possibly older, copy.
self.addEventListener("install", (event) => event.waitUntil((async () => {
  const cache = await caches.open(cacheName());
  await cache.addAll(self.PRECACHE.files.map((file) => new Request(new URL(file, ROOT), { cache: "reload" })));
  await self.skipWaiting();
})()));

self.addEventListener("activate", (event) => event.waitUntil((async () => {
  const old = self.swRules.staleCaches(await caches.keys(), cacheName());
  await Promise.all(old.map((name) => caches.delete(name)));
  await self.clients.claim();
})()));

const state = { slowUntil: 0 };
self.addEventListener("fetch", (event) => {
  const key = self.swRules.cacheKey(event.request, ROOT);
  if (!key) return;
  const cache = caches.open(self.swRules.cacheNameFor(key, ROOT, cacheName()));
  event.respondWith(self.swRules.networkFirst(key, event.request, {
    state,
    keep: (promise) => event.waitUntil(promise),
    load: (request) => fetch(request),
    match: async (k) => (await cache).match(k, { ignoreVary: true }),
    put: async (k, response) => (await cache).put(k, response),
  }));
});

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data.json(); } catch { /* no payload, or not JSON: use the defaults */ }
  // Every push must show a notification, or Safari may drop the subscription.
  event.waitUntil(self.registration.showNotification(data.title || "Tools", {
    body: data.body || "",
    icon: "icons/icon-192.png",
    data: { url: data.url || "" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // Relative to the hub root; anything that points outside it opens the hub instead.
  const target = new URL(event.notification.data.url, ROOT).href;
  const url = target.startsWith(ROOT) ? target : ROOT;
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: "window" });
    if (open) await (await open.focus()).navigate(url);
    else await self.clients.openWindow(url);
  })());
});
