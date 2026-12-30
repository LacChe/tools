// Sample rows for scripts/screenshots.mjs: what the fake Supabase answers with. All made up. Every date is worked out
// from the frozen "today", so the screens look the same on every run.

export const USER_ID = "00000000-0000-4000-8000-000000000001";
export const CYCLE_PASSWORD = "screenshot-password";

const addDays = (iso, n) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const uuid = (n) => `00000000-0000-4000-9000-${String(n).padStart(12, "0")}`;

// { table name: rows }. apps is the list of ids from tools.json: the user may use all of them.
export function sampleTables(today, apps) {
  const day = (n) => addDays(today, n);
  const stamp = (n, hour = 12) => `${day(n)}T${String(hour).padStart(2, "0")}:00:00+00:00`;
  const t = {};

  t.hub_app_access = apps.map((app_id) => ({ user_id: USER_ID, app_id }));
  t.hub_profiles = [{ user_id: USER_ID, display_name: "Sam" }];

  // To-do
  const task = (id, list, title, done = false) => ({ id, client_id: uuid(id), list, title, done, position: id });
  t.todo_tasks = [
    task(1, "short", "Water the plants"),
    task(2, "short", "Reply to the landlord about the kitchen tap"),
    task(3, "short", "Buy oat milk", true),
    task(4, "short", "Book a dentist appointment"),
    task(5, "short", "Return the library books", true),
    task(6, "long", "Plan the spring trip"),
    task(7, "long", "Learn to bake sourdough"),
    task(8, "long", "Sort the old photos", true),
  ];
  t.todo_templates = [
    { id: 1, client_id: uuid(101), name: "Morning", tasks: ["Stretch", "Make tea", "Check the calendar"] },
    { id: 2, client_id: uuid(102), name: "Packing", tasks: ["Passport", "Charger", "Toothbrush"] },
  ];
  t.todo_widget = [];

  // Expenses
  const cats = ["food", "drink", "transport", "housing", "utilities", "health", "entertainment", "clothes", "supplies",
    "maintenance", "education", "travel", "gift", "other"];
  t.expenses_categories = cats.map((slug, i) => ({
    slug, label_en: slug[0].toUpperCase() + slug.slice(1), label_zh: null, sort_order: i + 1,
  }));
  t.expenses_currencies = [["USD", "US dollar"], ["CNY", "Chinese yuan"], ["EUR", "Euro"]]
    .map(([code, label_en], i) => ({ code, label_en, label_zh: null, sort_order: i + 1 }));
  t.expenses_settings = [{ user_id: USER_ID, default_currency: "USD" }];
  let id = 0;
  const spend = (n, category, amount, currency = "USD") =>
    ({ id: ++id, entry_date: day(n), category, currency, amount, created_at: stamp(n) });
  t.expenses_entries = [
    spend(0, "food", 23.4), spend(0, "drink", 4.5), spend(0, "transport", 2.9),
    spend(-1, "food", 41.2), spend(-1, "entertainment", 18), spend(-1, "transport", 88, "CNY"),
    spend(-2, "housing", 950), spend(-2, "utilities", 72.15), spend(-2, "food", -12),
    spend(-4, "health", 30), spend(-4, "supplies", 14.99),
    spend(-6, "food", 56.8), spend(-6, "clothes", 64),
    spend(-9, "travel", 210), spend(-12, "gift", 35), spend(-15, "education", 49),
    spend(-18, "maintenance", 27.5), spend(-21, "food", 33.1), spend(-24, "drink", 12), spend(-27, "other", 8),
  ];

  // Exercise
  t.exercise_categories = [["push", "Push"], ["pull", "Pull"], ["legs", "Legs"], ["cardio", "Cardio"]]
    .map(([slug, label_en], i) => ({ slug, label_en, label_zh: null, sort_order: i + 1 }));
  const creator = { display_name: "Sam" };
  const exercise = (i, name_en, category, required, optional, primary, more = {}) => ({
    id: i, created_by: USER_ID, name_en, name_zh: null, parent_id: null, category, required_metrics: required,
    optional_metrics: optional, primary_metric: primary, unilateral: false, archived: false, creator, ...more,
  });
  t.exercise_catalog = [
    exercise(1, "Bench press", "push", ["weight", "reps"], [], "weight"),
    exercise(2, "Incline bench press", "push", ["weight", "reps"], [], "weight", { parent_id: 1 }),
    exercise(3, "Deadlift", "pull", ["weight", "reps"], [], "weight"),
    exercise(4, "Single-arm row", "pull", ["weight", "reps"], [], "volume", { unilateral: true }),
    exercise(5, "Plank", "push", ["duration"], ["weight"], "duration"),
    exercise(6, "Running", "cardio", ["distance"], ["duration"], "distance",
      { created_by: uuid(900), creator: { display_name: "Alex" } }),
    exercise(7, "Leg press", "legs", ["weight", "reps"], [], "weight", { archived: true }),
  ];
  const routine = (i, name_en, items) =>
    ({ id: i, created_by: USER_ID, name_en, name_zh: null, notes: null, items, archived: false, creator });
  t.exercise_routines = [
    routine(1, "Upper body", [{ exercise_id: 1, sets: 3 }, { exercise_id: 4, sets: 3 }, { exercise_id: 5, sets: 2 }]),
    routine(2, "Deadlift day", [{ exercise_id: 3, sets: 5 }, { exercise_id: 6, sets: 1 }]),
  ];
  let setId = 0;
  const set = (session_id, position, exercise_id, values) => ({
    id: ++setId, user_id: USER_ID, session_id, exercise_id, position, reps: null, weight: null, duration_sec: null,
    distance_m: null, rpe: null, side: null, is_warmup: false, notes: null, client_id: uuid(1000 + setId), ...values,
  });
  const session = (sid, n, routine_id, notes, list) => ({
    id: sid, user_id: USER_ID, entry_date: day(n), routine_id, bodyweight: 68.5, notes,
    exercise_sets: list.map(([exercise_id, values], i) => set(sid, i + 1, exercise_id, values)),
  });
  const bench = (w) => [[1, { weight: 40, reps: 8, is_warmup: true }], [1, { weight: w, reps: 8 }], [1, { weight: w, reps: 7 }]];
  t.exercise_sessions = [];
  for (let i = 8; i >= 1; i--) {
    t.exercise_sessions.push(session(i + 1, -i * 7, null, i % 3 === 0 ? "Felt strong" : null, [
      ...bench(70 - i * 2.5), [3, { weight: 120 - i * 5, reps: 5 }],
      [4, { weight: 22, reps: 10, side: "left" }], [4, { weight: 22, reps: 10, side: "right" }],
      [5, { duration_sec: 90 - i * 5 }], [6, { distance_m: 3000, duration_sec: 1080 }],
    ]));
  }
  // Today: the Upper body routine, partly done, so both logged sets and drafts show.
  t.exercise_sessions.push(session(1, 0, 1, "Short on time", [...bench(72.5)]));
  t.exercise_sessions.reverse();
  t.exercise_sets = t.exercise_sessions.flatMap((s) => s.exercise_sets);

  // Nutrition
  let entryId = 0;
  const meal = (n, name, qty_value, qty_unit, protein, fat, carbs, hour = 8) => ({
    id: ++entryId, client_id: uuid(2000 + entryId), entry_date: day(n), name, qty_value, qty_unit, protein, fat, carbs,
    created_at: stamp(n, hour),
  });
  t.nutrition_entries = [
    meal(0, "Greek yoghurt", 200, "g", 20, 4, 8, 7),
    meal(0, "Oats with banana", 1, "serving", 12, 7, 68, 8),
    meal(0, "Chicken rice bowl", 1, "serving", 42, 14, 70, 12),
    meal(0, null, null, null, 6, 9, 22, 15),
  ];
  for (let i = 1; i <= 45; i++) {
    if (i % 11 === 0) continue;
    const k = 0.75 + ((i * 7) % 10) / 20;
    t.nutrition_entries.push(meal(-i, "Daily total", null, null, Math.round(140 * k), Math.round(65 * (1.6 - k)), Math.round(240 * k)));
  }
  t.nutrition_incomplete_days = [{ entry_date: day(-3) }, { entry_date: day(-17) }];
  t.nutrition_body_metrics = Array.from({ length: 22 }, (_, i) => ({
    id: i + 1, entry_date: day(-2 * (21 - i)), weight_kg: Math.round((71 - i * 0.14 + ((i * 3) % 5) / 10) * 10) / 10,
    note: i === 21 ? "After a run" : null,
  }));
  t.nutrition_goals = [
    { effective_from: day(-120), protein: 130, fat: 70, carbs: 260 },
    { effective_from: day(-30), protein: 140, fat: 65, carbs: 240 },
  ];
  const food = (i, name, qty_value, qty_unit, protein, fat, carbs, used, last_amount = null) => ({
    id: i, client_id: uuid(3000 + i), name, qty_value, qty_unit, protein, fat, carbs, last_amount,
    last_used_at: used === null ? null : stamp(-used),
  });
  t.nutrition_presets = [
    food(1, "Greek yoghurt", 100, "g", 10, 2, 4, 0, 200),
    food(2, "Egg", 1, "serving", 6, 5, 0.5, 1, 2),
    food(3, "Protein shake", 1, "serving", 25, 2, 4, 2),
    food(4, "Banana", 1, "serving", 1, 0.3, 27, 3),
    food(5, "Rice, cooked", 100, "g", 2.7, 0.3, 28, 4, 180),
    food(6, "Chicken breast", 100, "g", 31, 3.6, 0, 5),
    food(7, "Olive oil", null, null, 0, 14, 0, null),
  ];

  // Cycle: the rows are encrypted, so screenshots.mjs builds them from cycleEntries().
  t.cycle_entries = [];
  t.cycle_keys = [];

  // Wachter
  const item = (i, book, col, row, label, title) => ({
    id: i, book, col, row, label_en: label, label_zh: label, title_en: title, title_zh: title,
    body_en: `<p>${title}: a sample entry, long enough to show how a paragraph wraps in the panel.</p>
      <h3>Steps</h3><ul><li>Notice what is <strong>already there</strong>.</li><li>Name it in <em>one</em> sentence.</li></ul>
      <blockquote>A quoted line from the book.</blockquote>`,
    body_zh: `<p>${title}</p>`,
  });
  t.wachter_items = [
    item(1, "wf", 0, 0, "Attention", "Training attention"),
    item(2, "wf", 1, 0, "Body scan", "Scanning the body"),
    item(3, "wf", 2, 0, "Gap", "Finding the gap"),
    item(4, "sw", 0, 1, "Posture", "Sitting posture"),
    item(5, "sw", 1, 1, "Breath", "Following the breath"),
    item(6, "sw", 2, 1, "Open view", "Open awareness"),
    item(7, "wf", 0, 3, "Labelling", "Labelling thoughts"),
    item(8, "sw", 1, 3, "Walking", "Walking practice"),
    item(9, "wf", 3, 2, "Resting", "Resting without a task"),
    // Far to the right: seen once the diagram is scrolled to its end.
    item(10, "sw", 7, 0, "Returning", "Coming back"),
    item(11, "wf", 7, 2, "Closing", "Closing a session"),
  ];
  const link = (from_id, to_id, kind = "required", back_ref = false) => ({ from_id, to_id, kind, back_ref });
  t.wachter_links = [
    link(1, 2), link(2, 3), link(4, 5), link(5, 6), link(1, 5, "optional"), link(7, 8), link(8, 9),
    link(6, 9, "optional"), link(3, 1, "optional", true), link(10, 11),
  ];

  return t;
}

// The plain cycle entries: seven periods about 28 days apart, the last one 9 days ago.
export function cycleEntries(today) {
  const out = [];
  const starts = [-9, -37, -66, -93, -121, -150, -178];
  const flows = ["medium", "heavy", "medium", "light", "spotting"];
  const pains = ["moderate", "severe", "mild", null, null];
  starts.forEach((start, c) => {
    flows.slice(0, c % 3 === 0 ? 4 : 5).forEach((flow, i) => {
      out.push({ v: 1, date: addDays(today, start + i), flow, pain: pains[i], note: i === 0 ? "Started in the morning" : "" });
    });
    out.push({ v: 1, date: addDays(today, start + 14), flow: "none", pain: "mild", note: "" });
  });
  return out;
}
