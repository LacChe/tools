// The only module that talks to Supabase. Reads return plain rows and throw on error; writes go on the save queue
// (shared/outbox.js), so they return at once and every read below already includes them. Never touches the DOM.
// Client queries never filter by user_id: the column default and row-level security handle it.
import { overlay } from "../../shared/outbox.js?v=1";

const PAGE = 1000; // Supabase's default row limit per request
const ENTRY = "client_id, entry_date, name, qty_value, qty_unit, protein, fat, carbs, created_at";
const PRESET = "client_id, name, qty_value, qty_unit, protein, fat, carbs, last_used_at, last_amount";
const WEIGHT = "entry_date, weight_kg, note";
const check = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

const by = (key, up = 1) => (a, b) => (a[key] < b[key] ? -up : a[key] > b[key] ? up : 0);
const within = (from, to) => (row) => row.entry_date >= from && row.entry_date <= to;
// Each table's rows with the unsent changes made, filtered and ordered as the server would.
const entriesWith = (rows, changes, from, to) =>
  overlay(rows, changes, "nutrition_entries").filter(within(from, to)).sort((a, b) => by("entry_date")(a, b) || Date.parse(a.created_at) - Date.parse(b.created_at));
const daysWith = (rows, changes, from, to) => overlay(rows, changes, "nutrition_incomplete_days").filter(within(from, to));
const weightsWith = (rows, changes, from, to) => overlay(rows, changes, "nutrition_body_metrics").filter(within(from, to)).sort(by("entry_date"));
const goalsWith = (rows, changes) => overlay(rows, changes, "nutrition_goals").sort(by("effective_from"));
const presetsWith = (rows, changes) => overlay(rows, changes, "nutrition_presets").sort(by("last_used_at", -1));

// The fields a form changed, so an old copy does not undo a change made on another device.
const changedFields = (before, after) => Object.fromEntries(Object.entries(after).filter(([k, v]) => (before[k] ?? null) !== (v ?? null)));

// save(change) queues a write; pending() is what is still waiting.
export function createStore(sb, save, pending) {
  // Goals and saved foods do not change from day to day, so they are read once until the server gets something new.
  const memo = {};
  const once = (key, load) => (memo[key] ??= load().catch((e) => { delete memo[key]; throw e; }));
  const queue = (label, change) => save({ app: "nutrition", label, ...change });

  // Rows of a date range, in pages.
  async function between(table, columns, from, to, order) {
    const rows = [];
    for (let i = 0; ; i += PAGE) {
      let q = sb.from(table).select(columns).gte("entry_date", from).lte("entry_date", to);
      for (const column of order) q = q.order(column);
      const page = check(await q.range(i, i + PAGE - 1));
      rows.push(...page);
      if (page.length < PAGE) return rows;
    }
  }
  const server = {
    entries: (from, to) => between("nutrition_entries", ENTRY, from, to, ["entry_date", "created_at", "id"]),
    days: (from, to) => between("nutrition_incomplete_days", "entry_date", from, to, ["entry_date"]),
    weights: (from, to) => between("nutrition_body_metrics", WEIGHT, from, to, ["entry_date"]),
    goals: () => once("goals", async () => check(await sb.from("nutrition_goals").select("effective_from, protein, fat, carbs").order("effective_from"))),
    presets: () => once("presets", async () => check(await sb.from("nutrition_presets").select(PRESET).order("id", { ascending: false }))),
  };

  return {
    // Read goals and saved foods again next time: the server has something new, or another device may.
    forget() { delete memo.goals; delete memo.presets; },

    // One day as the server has it, and the same with unsent changes made. applyDay is safe to repeat.
    async day(date) {
      const [entries, goals, days, foods] = await Promise.all([server.entries(date, date), server.goals(), server.days(date, date), server.presets()]);
      return { date, entries, goals, days, foods };
    },
    emptyDay: (date) => ({ date, entries: [], goals: [], days: [], foods: [] }),
    applyDay: ({ date, entries, goals, days, foods }, changes) => ({
      date,
      entries: entriesWith(entries, changes, date, date),
      goals: goalsWith(goals, changes),
      days: daysWith(days, changes, date, date),
      foods: presetsWith(foods, changes),
    }),
    weightDay: (date) => server.weights(date, date),
    applyWeightDay: (date, rows, changes) => weightsWith(rows, changes, date, date),

    // Entry[], inclusive, ordered by entry_date then created_at.
    async entriesBetween(from, to) { return entriesWith(await server.entries(from, to), pending(), from, to); },
    // Set<date> of days marked incomplete.
    async incompleteDays(from, to) { return new Set(daysWith(await server.days(from, to), pending(), from, to).map((r) => r.entry_date)); },
    // Weight[] ascending, inclusive.
    async weights(from, to) { return weightsWith(await server.weights(from, to), pending(), from, to); },
    // Goal[] ascending by effective_from.
    async goals() { return goalsWith(await server.goals(), pending()); },
    // Preset[], most recently used first.
    async presets() { return presetsWith(await server.presets(), pending()); },

    // fields: entry_date, name?, qty_value?, qty_unit?, protein, fat, carbs
    async addEntry(fields) {
      const client_id = crypto.randomUUID();
      queue(`${fields.entry_date} · ${fields.name || ""}`, {
        op: "insert", table: "nutrition_entries", values: { client_id, created_at: new Date().toISOString(), ...fields }, makes: client_id,
      });
    },

    async updateEntry(entry, fields) {
      const values = changedFields(entry, fields);
      if (!Object.keys(values).length) return;
      queue(`${entry.entry_date} · ${fields.name || entry.name || ""}`, {
        op: "update", table: "nutrition_entries", values, match: { client_id: entry.client_id }, needs: [entry.client_id],
      });
    },

    async deleteEntry(entry) {
      queue(`${entry.entry_date} · × ${entry.name || ""}`, {
        op: "delete", table: "nutrition_entries", match: { client_id: entry.client_id }, needs: [entry.client_id],
      });
    },

    async setIncomplete(entry_date, isIncomplete) {
      queue(`${entry_date} · ${isIncomplete ? "◐" : "●"}`, isIncomplete
        ? { op: "upsert", table: "nutrition_incomplete_days", values: { entry_date }, onConflict: "user_id,entry_date" }
        : { op: "delete", table: "nutrition_incomplete_days", match: { entry_date } });
    },

    // One weight per day: logging again for the same date replaces it.
    async setWeight(entry_date, weight_kg, note) {
      queue(`${entry_date} · ${weight_kg} kg`, {
        op: "upsert", table: "nutrition_body_metrics", values: { entry_date, weight_kg, note: note || null }, onConflict: "user_id,entry_date",
      });
    },

    async deleteWeight(entry_date) {
      queue(`${entry_date} · × kg`, { op: "delete", table: "nutrition_body_metrics", match: { entry_date } });
    },

    // Insert, or update when an existing food is given. An edit forgets the last amount: it may no longer fit.
    async savePreset(fields, existing) {
      if (!existing) {
        const client_id = crypto.randomUUID();
        queue(fields.name, {
          op: "insert", table: "nutrition_presets", values: { client_id, last_used_at: new Date().toISOString(), ...fields }, makes: client_id,
        });
        return { client_id, ...fields };
      }
      const values = changedFields(existing, fields);
      if (Object.keys(values).length) queue(fields.name, {
        op: "update", table: "nutrition_presets", values: { ...values, last_amount: null },
        match: { client_id: existing.client_id }, needs: [existing.client_id],
      });
      return { ...existing, ...fields };
    },

    async deletePreset(food) {
      queue(`× ${food.name}`, { op: "delete", table: "nutrition_presets", match: { client_id: food.client_id }, needs: [food.client_id] });
    },

    // Remembers the amount just added and sets last_used_at to now.
    async touchPreset(food, amount) {
      queue(food.name, {
        op: "update", table: "nutrition_presets", values: { last_amount: amount, last_used_at: new Date().toISOString() },
        match: { client_id: food.client_id }, needs: [food.client_id],
      });
    },

    // A second goal for the same date replaces the first.
    async addGoal({ effective_from, protein, fat, carbs }) {
      queue(`${effective_from} · ${protein}/${fat}/${carbs}`, {
        op: "upsert", table: "nutrition_goals", values: { effective_from, protein, fat, carbs }, onConflict: "user_id,effective_from",
      });
    },
  };
}
