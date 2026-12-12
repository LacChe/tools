// Sign-in and access check for both SFDX pages. English only, on purpose (see CONVENTIONS.md, rule 12).
// This gates the app, not the content: the source is public.
import { sb, requireAuth } from "../../auth.js";

await requireAuth();
const status = document.getElementById("status");
const { data, error } = await sb.from("hub_app_access").select("app_id").eq("app_id", "sfdx");

export const ok = !error && data.length > 0;
if (error) status.textContent = `Could not load data: ${error.message}`;
else if (!data.length) status.textContent = "No access to this app.";
else {
  status.hidden = true;
  document.getElementById("app").hidden = false;
}
