// A write that only happens if the row is still as this device last saw it, for data where one device must never
// overwrite another's change. No DOM and no client here: table() returns a new query on the table.
//   { match, onConflict, base, values, conflict }
// base: the row's updated_at as last seen, or null if there was none. values: the new row with its own updated_at, or
// null to delete. conflict: the words for the not-saved list. Safe to send twice.
export async function sendGuarded(table, { match, onConflict, base, values, conflict }) {
  // A delete with no version seen has nothing it may remove: only the check below applies.
  if (values || base !== null) {
    const seen = { ...match, updated_at: base };
    const write = !values ? table().delete().match(seen)
      : base === null ? table().upsert(values, { onConflict, ignoreDuplicates: true })
      : table().update(values).match(seen);
    const done = await write.select("updated_at");
    if (done.error || done.data.length) return done;
  }
  // Nothing was written. It may be because this change already arrived and only the reply was lost.
  const now = await table().select("updated_at").match(match).maybeSingle();
  if (now.error) return now;
  const arrived = values ? now.data && Date.parse(now.data.updated_at) === Date.parse(values.updated_at) : !now.data;
  return arrived ? { error: null, status: 200 } : { error: { message: conflict }, status: 409 };
}
