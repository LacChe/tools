// Ties the device copy (cache.js) and the save queue (outbox.js) to the signed-in user, Supabase and the page.
//   const { cache, hasAccess, save, live } = openData(await requireAuth());
import { sb } from "../auth.js";
import { createCache } from "./cache.js?v=3";
import { createOutbox } from "./outbox.js?v=1";
import { showFailed } from "./failed-list.js?v=3";
import { check } from "./db.js";
import { sendGuarded } from "./guarded.js";

// A faint line at the top edge (base.css) while something on screen could not be refreshed.
const showStale = (stale) => document.documentElement.toggleAttribute("data-stale", stale);

// The one place a queued change becomes a request. Every op is safe to send twice.
function request(c) {
  if (c.op === "guarded") return sendGuarded(() => sb.from(c.table), c);
  if (c.op === "rpc") return sb.rpc(c.fn, c.args);
  const table = sb.from(c.table);
  if (c.op === "insert") return table.upsert(c.values, { onConflict: "client_id", ignoreDuplicates: true });
  if (c.op === "upsert") return table.upsert(c.values, { onConflict: c.onConflict });
  if (c.op === "update") return table.update(c.values).match(c.match);
  return table.delete().match(c.match);
}
async function send(change) {
  const { error, status } = await request(change);
  if (!error) return { ok: true };
  // No network, an expired sign-in, too many requests or a server fault: keep it and try again later.
  return { retry: !status || status === 401 || status === 429 || status >= 500, message: error.message };
}
const lock = navigator.locks && ((job) => navigator.locks.request("hub.outbox", job));

let opened; // one per page

export function openData(session) {
  if (opened) return opened;
  const userId = session.user.id;
  const cache = createCache(localStorage, userId, showStale);
  const outbox = createOutbox({
    storage: localStorage, userId, send, lock,
    onChange: () => document.dispatchEvent(new Event("outbox:change")),
    onSent: (change) => document.dispatchEvent(new CustomEvent("outbox:sent", { detail: change })),
  });
  const flush = () => outbox.flush();
  addEventListener("online", flush);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") flush(); });
  showFailed(outbox);
  flush();

  // Shows the change now (through live() below), then sends it.
  const save = (change) => {
    outbox.add(change);
    flush();
    document.dispatchEvent(new Event("hub:done")); // a theme may mark the moment (shared/theme-slots.js)
  };

  // Data on screen = what the server has, plus the changes it does not have yet.
  //   name()            the copy's name, starting with the app id
  //   load()            reads it from the server
  //   apply(data, list) data with those changes made; applying one twice must be harmless, or be fixed by a reload
  //   draw(data)        shows it
  //   empty()           optional: what to build on when there is no copy and the server cannot be reached
  function live({ name, load, apply, draw, empty }) {
    let base, at;
    const show = () => { if (at !== undefined && at === name()) draw(apply(base, outbox.pending())); };
    async function refresh() {
      const wanted = name();
      try {
        await cache.cached(wanted, load, (data) => {
          if (wanted !== name()) return;
          [base, at] = [data, wanted];
          show();
        });
      } catch (e) {
        if (empty && wanted === name() && at !== wanted) { [base, at] = [empty(), wanted]; show(); }
        throw e;
      }
    }
    document.addEventListener("outbox:change", show);
    document.addEventListener("outbox:sent", ({ detail }) => {
      if (at === undefined || at !== name()) return;
      base = apply(base, [detail]);
      cache.put(at, base);
      show();
      if (!outbox.pending().length) refresh().catch(() => {}); // the server's own numbers, order and totals
    });
    return { refresh, show };
  }

  // Whether the user may use an app, answered from this device when it can be.
  const hasAccess = (app) => cache.access(app,
    async () => check(await sb.from("hub_app_access").select("app_id").eq("app_id", app)).length > 0,
    () => location.reload());
  opened = { cache, outbox, hasAccess, save, live };
  return opened;
}
