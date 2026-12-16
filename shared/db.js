// Small helpers for Supabase data. Pure: no page and no client, so anything can import them.

// The data from a Supabase answer, or a thrown error.
export const check = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

// The fields a form changed, so saving an old copy does not undo a change made on another device.
export const changedFields = (before, after) => Object.fromEntries(Object.entries(after).filter(([k, v]) => (before[k] ?? null) !== (v ?? null)));
