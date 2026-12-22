// Registers the hub's one service worker (sw.js). auth.js imports this, so every page does; push.js uses it too.
const SW_URL = new URL("../sw.js", import.meta.url).href;
export const SCOPE_URL = new URL("../", import.meta.url).href;

// "none": the lists sw.js imports are always asked of the server, never taken from the HTTP cache.
export const registerWorker = () => navigator.serviceWorker.register(SW_URL, { scope: SCOPE_URL, updateViaCache: "none" });

if ("serviceWorker" in navigator) registerWorker().catch(() => {}); // without it the app works as before, online only
