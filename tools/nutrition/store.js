// The only module that talks to Supabase. Returns plain rows, throws on error, never touches the DOM.
// Client queries never filter by user_id: the column default and row-level security handle it.

const PAGE = 1000; // Supabase's default row limit per request
const ENTRY = "id, entry_date, name, qty_value, qty_unit, protein, fat, carbs, created_at";
const PRESET = "id, name, qty_value, qty_unit, protein, fat, carbs, last_used_at, last_amount";
const WEIGHT = "entry_date, weight_kg, note";
const check = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

// onSave runs after anything is written, so the caller can drop its copies.
export function createStore(sb, onSave = () => {}) {
  // Goals and saved foods do not change from day to day, so they are read once until something is saved.
  const memo = {};
  const once = (key, load) => (memo[key] ??= load().catch((e) => { delete memo[key]; throw e; }));
  return {
    // Read goals and saved foods again next time: the page was away and another device may have changed them.
    forget() { delete memo.goals; delete memo.presets; },

    // Entry[], inclusive, ordered by entry_date then created_at; pages of 1000 inside.
    async entriesBetween(from, to) {
      const rows = [];
      for (let i = 0; ; i += PAGE) {
        const page = check(await sb.from("nutrition_entries").select(ENTRY)
          .gte("entry_date", from).lte("entry_date", to)
          .order("entry_date").order("created_at").order("id").range(i, i + PAGE - 1));
        rows.push(...page);
        if (page.length < PAGE) return rows;
      }
    },

    // fields: entry_date, name?, qty_value?, qty_unit?, protein, fat, carbs
    async addEntry(fields) {
      const row = check(await sb.from("nutrition_entries").insert(fields).select(ENTRY).single());
      onSave();
      return row;
    },

    async updateEntry(id, fields) {
      const row = check(await sb.from("nutrition_entries").update(fields).eq("id", id).select(ENTRY).single());
      onSave();
      return row;
    },

    async deleteEntry(id) {
      check(await sb.from("nutrition_entries").delete().eq("id", id));
      onSave();
    },

    // Set<date> of days marked incomplete.
    async incompleteDays(from, to) {
      const rows = check(await sb.from("nutrition_incomplete_days").select("entry_date")
        .gte("entry_date", from).lte("entry_date", to));
      return new Set(rows.map((r) => r.entry_date));
    },

    async setIncomplete(entry_date, isIncomplete) {
      if (isIncomplete) {
        check(await sb.from("nutrition_incomplete_days").upsert({ entry_date }, { onConflict: "user_id,entry_date" }));
      } else {
        check(await sb.from("nutrition_incomplete_days").delete().eq("entry_date", entry_date));
      }
      onSave();
    },

    // Goal[] ascending by effective_from.
    goals() {
      return once("goals", async () => check(await sb.from("nutrition_goals").select("effective_from, protein, fat, carbs").order("effective_from")));
    },

    // Weight[] ascending, inclusive; pages of 1000 inside.
    async weights(from, to) {
      const rows = [];
      for (let i = 0; ; i += PAGE) {
        const page = check(await sb.from("nutrition_body_metrics").select(WEIGHT)
          .gte("entry_date", from).lte("entry_date", to).order("entry_date").range(i, i + PAGE - 1));
        rows.push(...page);
        if (page.length < PAGE) return rows;
      }
    },

    // One weight per day: logging again for the same date replaces it.
    async setWeight(entry_date, weight_kg, note) {
      const row = check(await sb.from("nutrition_body_metrics")
        .upsert({ entry_date, weight_kg, note: note || null }, { onConflict: "user_id,entry_date" })
        .select(WEIGHT).single());
      onSave();
      return row;
    },

    async deleteWeight(entry_date) {
      check(await sb.from("nutrition_body_metrics").delete().eq("entry_date", entry_date));
      onSave();
    },

    // Preset[], most recently used first.
    presets() {
      return once("presets", async () => check(await sb.from("nutrition_presets").select(PRESET).order("last_used_at", { ascending: false, nullsFirst: false }).order("id", { ascending: false })));
    },

    // Insert, or update when id is given. An edit forgets the last amount: it may no longer fit the new values.
    async savePreset(fields, id) {
      const q = sb.from("nutrition_presets");
      const row = check(await (id == null ? q.insert(fields) : q.update({ ...fields, last_amount: null }).eq("id", id)).select(PRESET).single());
      delete memo.presets;
      onSave();
      return row;
    },

    async deletePreset(id) {
      check(await sb.from("nutrition_presets").delete().eq("id", id));
      delete memo.presets;
      onSave();
    },

    // Remembers the amount just added and sets last_used_at to now.
    async touchPreset(id, amount) {
      check(await sb.from("nutrition_presets").update({ last_amount: amount, last_used_at: new Date().toISOString() }).eq("id", id));
      delete memo.presets;
      onSave();
    },

    // Upsert on (user_id, effective_from): a second save for the same date replaces the first.
    async addGoal({ effective_from, protein, fat, carbs }) {
      const row = check(await sb.from("nutrition_goals")
        .upsert({ effective_from, protein, fat, carbs }, { onConflict: "user_id,effective_from" })
        .select("effective_from, protein, fat, carbs").single());
      delete memo.goals;
      onSave();
      return row;
    },
  };
}
