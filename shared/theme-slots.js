// Puts a chosen theme's drawn art into its slots (shared/theme-rules.js). Loaded only when a theme is chosen.
// A theme's art.js sets window.hubArt = { <slot>: (layer, { still }) => cleanup }. It draws only inside `layer`, which
// sits behind the slot's content, takes no taps and is hidden from screen readers. still: draw without movement.
import { SLOTS } from "./theme-rules.js";

const art = globalThis.hubArt ?? {};
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const DONE_MS = 2000;
const mounted = new Map(); // layer -> { host, cleanup }
const still = () => reduced.matches || document.hidden;

function newLayer(slot) {
  const layer = document.createElement("span");
  layer.className = "theme-art";
  layer.dataset.art = slot;
  layer.setAttribute("aria-hidden", "true");
  return layer;
}

// A theme's broken art must not break the app.
function draw(slot, layer) {
  try { return art[slot](layer, { still: still() }); } catch (e) { console.warn(`theme art "${slot}":`, e); }
}

function unmount(layer) {
  try { mounted.get(layer)?.cleanup?.(); } catch (e) { console.warn("theme art cleanup:", e); }
  mounted.delete(layer);
  layer.remove();
}

function sync() {
  for (const [layer, { host }] of mounted) if (!host.isConnected || layer.parentNode !== host) unmount(layer);
  for (const [slot, selector] of Object.entries(SLOTS)) {
    if (!selector || !art[slot]) continue;
    for (const host of document.querySelectorAll(selector)) {
      if ([...host.children].some((c) => c.classList.contains("theme-art") && c.dataset.art === slot)) continue;
      const layer = newLayer(slot);
      if (host === document.body) layer.classList.add("theme-art-fixed");
      else {
        if (getComputedStyle(host).position === "static") host.style.position = "relative";
        host.style.isolation = "isolate";
      }
      host.append(layer);
      mounted.set(layer, { host, cleanup: draw(slot, layer) });
    }
  }
}

let queued = false;
const later = () => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => { queued = false; sync(); });
};
const redraw = () => { for (const layer of [...mounted.keys()]) unmount(layer); sync(); };

document.addEventListener("hub:done", () => {
  if (!art.done) return;
  const layer = newLayer("done");
  layer.classList.add("theme-art-fixed", "theme-art-done");
  document.body.append(layer);
  const cleanup = draw("done", layer);
  setTimeout(() => { try { cleanup?.(); } finally { layer.remove(); } }, DONE_MS);
});

// The browser's own bar takes the theme's page colour.
const meta = document.querySelector('meta[name="theme-color"]') ?? document.head.appendChild(Object.assign(document.createElement("meta"), { name: "theme-color" }));
meta.content = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();

// Changes inside a layer are the art drawing itself.
new MutationObserver((records) => {
  if (records.some((r) => !r.target.closest?.(".theme-art"))) later();
}).observe(document.body, { childList: true, subtree: true });
reduced.addEventListener("change", redraw);
document.addEventListener("visibilitychange", redraw);
sync();
