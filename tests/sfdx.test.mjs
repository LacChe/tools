// Expected results come from the confirmed examples (D-ids) in the "SFDX SOQL reference: step 1 report" doc, not from the code.
// Data checks (I-ids) are structural checks on soql-data.js, not behavior examples.
import { test } from "node:test";
import assert from "node:assert/strict";
import { unavailable, toggle, reset, summary, conflictIn, groupLabel } from "../tools/sfdx/soql-rules.js";
import { clauses, items, restrictions, conflicts, CONTEXTS } from "../tools/sfdx/soql-data.js";

const sel = (...ids) => new Set(ids);
const dimmed = (selected, context = "any") => new Set(unavailable(selected, context).keys());
const selectIds = clauses.find((c) => c.id === "select").groups.flatMap((g) => g.itemIds);
const orderIds = clauses.find((c) => c.id === "order-by").groups.flatMap((g) => g.itemIds);

// COUNT() ----------------------------------------------------------------------------------------
test("D1.1 COUNT() dims every other SELECT item and every ORDER BY item, with its reason", () => {
  const d = unavailable(sel("select-count-all"), "any");
  for (const id of [...selectIds.filter((i) => i !== "select-count-all"), ...orderIds]) assert.ok(d.has(id), id);
  assert.ok(!d.has("select-count-all"));
  assert.match(d.get("orderby-field")[0], /COUNT\(\) must be the only element in the SELECT list/);
});

test("D1.2 with ORDER BY selected, + on COUNT() does not select it and gives the reason", () => {
  const r = toggle(sel("orderby-field"), "select-count-all", "any");
  assert.ok(!r.selected.has("select-count-all"));
  assert.ok(r.selected.has("orderby-field"));
  assert.ok(r.reasons.length >= 1);
});

test("D1.3 COUNT() does not dim GROUP BY (that rule is not confirmed in the docs)", () => {
  const d = dimmed(sel("select-count-all"));
  for (const id of ["groupby-field", "groupby-rollup", "groupby-cube"]) assert.ok(!d.has(id), id);
});

// TYPEOF -----------------------------------------------------------------------------------------
test("D2.1 TYPEOF dims GROUP BY, ROLLUP, CUBE, HAVING, COUNT() and the select functions, not plain fields", () => {
  const d = dimmed(sel("select-typeof"));
  for (const id of ["groupby-field", "groupby-rollup", "groupby-cube", "groupby-having", "select-count-all", "select-sum",
    "select-tolabel", "select-format", "select-convertcurrency", "select-distance-geolocation", "select-date-functions"]) assert.ok(d.has(id), id);
  for (const id of ["select-field", "select-parent-field", "select-alias"]) assert.ok(!d.has(id), id);
});

test("D2.2 with GROUP BY selected, TYPEOF is dimmed (both directions)", () => {
  assert.ok(dimmed(sel("groupby-field")).has("select-typeof"));
});

// FIELDS() ---------------------------------------------------------------------------------------
test("D3.1 FIELDS(ALL) does not dim aggregates other than COUNT(), which COUNT() has its own rule for (not confirmed in the docs)", () => {
  const d = dimmed(sel("select-fields-all"));
  for (const id of ["select-count-field", "select-sum", "select-avg", "select-max"]) assert.ok(!d.has(id), id);
});

// FOR UPDATE and ORDER BY ------------------------------------------------------------------------
test("D4.1 FOR UPDATE dims the ORDER BY items", () => {
  const d = dimmed(sel("end-for-update"));
  for (const id of orderIds) assert.ok(d.has(id), id);
});

test("D4.2 with ORDER BY selected, FOR UPDATE and COUNT() are dimmed", () => {
  const d = dimmed(sel("orderby-field"));
  assert.ok(d.has("end-for-update"));
  assert.ok(d.has("select-count-all"));
});

// Context ----------------------------------------------------------------------------------------
test("D5.1 context Apex dims FIELDS(ALL) and FIELDS(CUSTOM), not FIELDS(STANDARD)", () => {
  assert.deepEqual([...dimmed(sel(), "apex")].sort(), ["select-fields-all", "select-fields-custom"]);
});

test("D6.1 context REST/SOAP dims nothing (the Apex-only rules are not confirmed in the docs)", () => {
  assert.equal(dimmed(sel(), "rest-soap").size, 0);
});

test("D7.1 context Bulk dims OFFSET, TYPEOF, FIELDS(ALL) and FIELDS(CUSTOM) and nothing else", () => {
  assert.deepEqual([...dimmed(sel(), "bulk")].sort(), ["offset-n", "select-fields-all", "select-fields-custom", "select-typeof"]);
});

// Selection --------------------------------------------------------------------------------------
test("D8.1 a selected item that a context change rules out stays selected and is marked", () => {
  const selected = sel("select-typeof");
  const d = unavailable(selected, "bulk");
  assert.ok(selected.has("select-typeof"));
  assert.ok(d.has("select-typeof"));
  assert.ok(d.get("select-typeof").length >= 1);
});

test("D8.2 switching the context back clears the mark and keeps the selection", () => {
  const selected = sel("select-typeof");
  assert.ok(!unavailable(selected, "any").has("select-typeof"));
  assert.ok(selected.has("select-typeof"));
});

test("D9.1 in Bulk, + on OFFSET does not select it and gives the reason", () => {
  const r = toggle(sel(), "offset-n", "bulk");
  assert.ok(!r.selected.has("offset-n"));
  assert.ok(r.reasons.length >= 1);
});

test("D9.2 + on an available item selects it, and + on a selected item deselects it", () => {
  const on = toggle(sel(), "select-field", "any");
  assert.ok(on.selected.has("select-field"));
  assert.equal(on.reasons, null);
  assert.ok(!toggle(on.selected, "select-field", "any").selected.has("select-field"));
});

test("D9.3 tapping + on a selected item in conflict deselects it", () => {
  assert.ok(!toggle(sel("select-typeof"), "select-typeof", "bulk").selected.has("select-typeof"));
});

test("D10.1 an item dimmed for two reasons shows both", () => {
  const d = unavailable(sel("select-count-all", "end-for-update"), "any");
  assert.equal(d.get("orderby-field").length, 2);
});

test("D11.1 Reset clears the selections and sets the context to Any", () => {
  const r = reset();
  assert.equal(r.selected.size, 0);
  assert.equal(r.context, "any");
  assert.equal(unavailable(r.selected, r.context).size, 0);
});

test("D11.2 nothing selected, context Any: no item is dimmed", () => {
  assert.equal(unavailable(sel(), "any").size, 0);
});

// Data checks ------------------------------------------------------------------------------------
const itemIds = new Set(items.map((i) => i.id));
const groupIds = clauses.flatMap((c) => c.groups).map((g) => g.id);

test("I1.1 ids are unique", () => {
  for (const list of [items.map((i) => i.id), restrictions.map((r) => r.id), clauses.map((c) => c.id), groupIds]) {
    assert.equal(new Set(list).size, list.length);
  }
});

test("I1.2 every referenced id exists", () => {
  const rIds = new Set(restrictions.map((r) => r.id));
  const ctx = new Set(CONTEXTS.map((c) => c.id));
  for (const g of clauses.flatMap((c) => c.groups)) for (const id of g.itemIds) assert.ok(itemIds.has(id), `group ${g.id}: ${id}`);
  for (const r of restrictions) for (const id of r.itemIds) assert.ok(itemIds.has(id), `restriction ${r.id}: ${id}`);
  for (const c of conflicts) {
    assert.ok(rIds.has(c.restrictionId), c.restrictionId);
    assert.ok(c.when.startsWith("context:") ? ctx.has(c.when.slice(8)) : itemIds.has(c.when), c.when);
    for (const b of c.blocks) assert.ok(itemIds.has(b), `conflict ${c.restrictionId}: ${b}`);
  }
});

test("I1.3 every verified entry has a docs link, and every item is in a group", () => {
  const inGroup = new Set(clauses.flatMap((c) => c.groups).flatMap((g) => g.itemIds));
  for (const i of items) {
    assert.ok(inGroup.has(i.id), `${i.id} is in no group`);
    if (i.verified) assert.match(i.url, /^https:\/\/developer\.salesforce\.com\//, i.id);
  }
  for (const r of restrictions) if (r.verified) assert.match(r.url, /^https:\/\/developer\.salesforce\.com\//, r.id);
});

test("I1.4 every item label fits on one line of a phone (30 characters or fewer)", () => {
  for (const i of items) assert.ok(i.label.length <= 30, `${i.id}: ${i.label}`);
});

// The clause rows ---------------------------------------------------------------------------------
const clause = (id) => clauses.find((c) => c.id === id);

test("D12.1 with nothing selected, a clause row shows its hint", () => {
  assert.equal(summary(clause("select"), sel()), clause("select").hint);
});

test("D12.2 a clause row lists what is selected in it, in clause order; other clauses are unaffected", () => {
  const picked = sel("select-count-field", "select-field");
  assert.equal(summary(clause("select"), picked), "field, COUNT(field)");
  assert.equal(summary(clause("where"), picked), clause("where").hint);
});

test("D12.3 a selected item that has become unavailable marks its clause, and no other clause", () => {
  const picked = sel("select-fields-all");
  assert.equal(conflictIn(clause("select"), picked, "any"), false);
  assert.equal(conflictIn(clause("select"), picked, "apex"), true);
  assert.equal(conflictIn(clause("where"), picked, "apex"), false);
});

test("I1.5 every clause has a hint", () => {
  for (const c of clauses) assert.ok(typeof c.hint === "string" && c.hint.length > 0, c.id);
});

test("I1.6 plain items exist and have no restrictions (they show no ? button)", () => {
  const plain = items.filter((i) => i.plain);
  assert.ok(plain.length >= 15);
  for (const i of plain) assert.ok(!restrictions.some((r) => r.itemIds.includes(i.id)), i.id);
});

// The group rows ----------------------------------------------------------------------------------
const group = (id) => clauses.flatMap((c) => c.groups).find((g) => g.id === id);

test("D13.1 a folded group shows its title and how many items it holds", () => {
  assert.equal(groupLabel(group("g-select-agg"), sel()), "Aggregates (8)");
});

test("D13.2 a folded group also shows how many of its items are selected", () => {
  assert.equal(groupLabel(group("g-select-agg"), sel("select-sum", "select-avg", "select-field")), "Aggregates (2/8)");
});

test("D13.3 a selected item that became unavailable marks its group, and no other group", () => {
  const picked = sel("select-fields-all");
  assert.equal(conflictIn(group("g-select-fields-fn"), picked, "apex"), true);
  assert.equal(conflictIn(group("g-select-agg"), picked, "apex"), false);
});

test("I1.7 in a clause with several groups every group of 2+ items is folded; a clause with one group is never folded", () => {
  for (const c of clauses) {
    for (const g of c.groups) {
      const folded = c.groups.length > 1 && g.itemIds.length > 1;
      assert.equal(g.collapsed, folded, `${c.id} / ${g.id}`);
    }
  }
});
