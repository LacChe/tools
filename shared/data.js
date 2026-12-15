// Ties the device copy (cache.js) to the signed-in user and Supabase.
//   const { cache, hasAccess } = openData(await requireAuth());
import { sb } from "../auth.js";
import { createCache } from "./cache.js?v=1";

// A faint line at the top edge (base.css) while something on screen could not be refreshed.
const showStale = (stale) => document.documentElement.toggleAttribute("data-stale", stale);

// Rows from a Supabase answer, or a thrown error.
export const rows = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

export function openData(session) {
  const cache = createCache(localStorage, session.user.id, showStale);
  // Whether the user may use an app, answered from this device when it can be.
  const hasAccess = (app) => cache.access(app,
    async () => rows(await sb.from("hub_app_access").select("app_id").eq("app_id", app)).length > 0,
    () => location.reload());
  return { cache, hasAccess };
}
