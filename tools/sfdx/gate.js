// Sign-in and access check for both SFDX pages. English only, on purpose (see CONVENTIONS.md, rule 12).
// This gates the app, not the content: the source is public.
import { requireAuth } from "../../auth.js";
import { openData } from "../../shared/data.js?v=5";

const { hasAccess } = openData(await requireAuth());
const status = document.getElementById("status");
let allowed = false;
let failure;
try { allowed = await hasAccess("sfdx"); } catch (e) { failure = e; }

export const ok = allowed;
if (failure) status.textContent = `Could not load data: ${failure.message}`;
else if (!allowed) status.textContent = "No access to this app.";
else {
  status.hidden = true;
  document.getElementById("app").hidden = false;
}
