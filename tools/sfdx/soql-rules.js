// Which SOQL items are unavailable, and why. Plain functions: no DOM, no storage.
// A conflict only counts when its restriction is verified, so a dagger item never blocks anything.
import { conflicts, items, restrictions } from "./soql-data.js?v=3";

const reasonOf = new Map(restrictions.filter((r) => r.verified).map((r) => [r.id, r.text]));

// selected: Set of item ids. context: "any" | "apex" | "rest-soap" | "bulk".
// Returns a Map: item id -> list of reasons. Works both ways: if A blocks B, then B being selected also rules out A.
// A selected item can be in the map (a conflict); the page marks it instead of deselecting it.
export function unavailable(selected, context = "any") {
  const out = new Map();
  const add = (id, reason) => {
    if (!out.has(id)) out.set(id, []);
    if (!out.get(id).includes(reason)) out.get(id).push(reason);
  };
  for (const { restrictionId, when, blocks } of conflicts) {
    const reason = reasonOf.get(restrictionId);
    if (!reason) continue;
    if (when === `context:${context}` || selected.has(when)) for (const id of blocks) add(id, reason);
    else if (!when.startsWith("context:") && blocks.some((id) => selected.has(id))) add(when, reason);
  }
  return out;
}

// The + button. An unselected item that is unavailable is not selected; the reasons come back instead.
export function toggle(selected, id, context) {
  if (!selected.has(id)) {
    const reasons = unavailable(selected, context).get(id);
    if (reasons) return { selected, reasons };
  }
  const next = new Set(selected);
  if (!next.delete(id)) next.add(id);
  return { selected: next, reasons: null };
}

export const reset = () => ({ selected: new Set(), context: "any" });

// What a clause row shows: the selected items in that clause (in clause order), or its hint when none are.
const labelOf = new Map(items.map((i) => [i.id, i.label]));
const idsIn = (part) => part.itemIds ?? part.groups.flatMap((g) => g.itemIds); // a group or a clause
export function summary(clause, selected) {
  const picked = idsIn(clause).filter((id) => selected.has(id)).map((id) => labelOf.get(id));
  return picked.length ? picked.join(", ") : clause.hint;
}

// True when a selected item in this clause or group is unavailable (its row shows a red dot).
export function conflictIn(part, selected, context) {
  const blocked = unavailable(selected, context);
  return idsIn(part).some((id) => selected.has(id) && blocked.has(id));
}

// What a folded group shows: "Aggregates (8)", or "Aggregates (2/8)" when 2 of them are selected.
export function groupLabel(group, selected) {
  const picked = group.itemIds.filter((id) => selected.has(id)).length;
  return `${group.title} (${picked ? picked + "/" : ""}${group.itemIds.length})`;
}
