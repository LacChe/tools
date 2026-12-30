// Screenshots every page of the site at phone size, with sample data and no real sign-in, so a change can be compared
// before and after, and a theme can be seen in every app.
//
//   node scripts/screenshots.mjs [--root DIR] [--out DIR] [--theme ID]
//   node scripts/screenshots.mjs --compare DIR_A DIR_B
//
// --root   the site to shoot (default: this repo). --out: where the PNGs go (default: <tmp>/hub-screenshots).
// --theme  saved as localStorage "hub.theme" before each page loads; "default" or nothing sets nothing.
// --only   shoot only the screens whose name contains this text.
//
// It serves the root itself, answers every Supabase request from screenshot-data.mjs (nothing reaches the server),
// blocks the service worker, freezes the clock and turns off animation, so two runs of one tree give the same pixels.
// It fails on a page's JavaScript error, a missing file, a request it has no answer for, or a screen that never shows.
// Uses the Playwright that is already installed; nothing to install.
import { createServer } from "node:http";
import { readFile, writeFile, mkdir, readdir, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { webcrypto } from "node:crypto";
import { tmpdir } from "node:os";
import { join, resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { sampleTables, cycleEntries, USER_ID, CYCLE_PASSWORD } from "./screenshot-data.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const { subtle } = webcrypto;

const NOW = "2026-12-30T12:00:00Z";
const TODAY = NOW.slice(0, 10);
const VIEWPORT = { width: 390, height: 844 };
const TIMEOUT = 15000;
const MANIFEST = "screens.txt"; // the files a run wrote, so the next run into the same folder can remove them

// Screens ---------------------------------------------------------------------------------------------------------
// name: the file name. path: the page. ready: a selector that is visible once the data is on screen.
// steps: taps and typing, as [action, selector, value]; each waits for its selector. after: a selector to wait for
// once they are done. empty: tables answered with no rows. session: false for signed out.
const tap = (selector) => ["tap", selector];
const type = (selector, value) => ["type", selector, value];
const pick = (selector, value) => ["pick", selector, value];

const TODO = "tools/todo/", EXP = "tools/expenses/", EXC = "tools/exercise/", CYC = "tools/cycle/";
const NUT = "tools/nutrition/", SFDX = "tools/sfdx/", WAC = "tools/wachter/";
// Tapping the Routines sub-tab also reaches the page's tab handler, which hides every view; Library shows it again.
const routines = [tap("#libTabRt"), tap('[data-view="library"]')];
const chooseExercise = [tap("#prEx"), tap("#pickList .ex-row:has-text('Bench press')")];

const SCREENS = [
  { name: "hub", path: "", ready: "#grid .tile" },
  { name: "hub-settings", path: "", ready: "#grid .tile", steps: [tap("#openSettings")] },
  { name: "hub-no-apps", path: "", ready: "#app", empty: ["hub_app_access"] },
  { name: "hub-not-saved", path: "", ready: ".unsaved", steps: [tap(".unsaved")], failed: true },
  { name: "login", path: "login.html", ready: "#form", session: false },
  { name: "login-old-password", path: "login.html", ready: "#form", session: false, oldPassword: true,
    steps: [type("#email", "sam@example.com"), type("#password", "new-password"), tap("#submit")], after: "#oldBox" },

  { name: "todo", path: TODO, ready: "#tasks li" },
  { name: "todo-long", path: TODO, ready: "#tasks li", steps: [tap("#tab_long")] },
  { name: "todo-add", path: TODO, ready: "#tasks li", steps: [tap("#openAdd")] },
  { name: "todo-templates", path: TODO, ready: "#tasks li", steps: [tap("#openTemplates")], after: "#templates li" },
  { name: "todo-template-edit", path: TODO, ready: "#tasks li",
    steps: [tap("#openTemplates"), tap("#templates li button >> nth=0")], after: "#templateForm" },
  { name: "todo-empty", path: TODO, ready: "#empty", empty: ["todo_tasks", "todo_templates"] },

  { name: "expenses", path: EXP, ready: "#list .row" },
  { name: "expenses-edit", path: EXP, ready: "#list .row", steps: [tap("#list .row >> nth=0")], after: "#editOverlay.open" },
  { name: "expenses-settings", path: EXP, ready: "#list .row", steps: [tap("#openSettings")] },
  { name: "expenses-reports", path: `${EXP}#reports`, ready: "#typeList .row" },
  { name: "expenses-reports-type", path: `${EXP}#reports`, ready: "#typeList .row",
    steps: [tap("#typeList .row >> nth=1")], after: ".detail-row" },
  { name: "expenses-empty", path: EXP, ready: "#list .empty", empty: ["expenses_entries"] },
  { name: "expenses-reports-empty", path: `${EXP}#reports`, ready: "#reportEmpty", empty: ["expenses_entries"] },

  { name: "exercise-log", path: EXC, ready: "#logDrafts .draft-row" },
  { name: "exercise-log-empty", path: EXC, ready: "#logEmpty", empty: ["exercise_sessions", "exercise_sets"] },
  { name: "exercise-set-form", path: EXC, ready: "#logList .log-set", steps: [tap("#logList .log-set >> nth=1")], after: "#setOverlay.open" },
  { name: "exercise-picker", path: EXC, ready: "#logList .log-set", steps: [tap("#logAdd")], after: "#pickList .ex-row" },
  { name: "exercise-routine-picker", path: EXC, ready: "#logList .log-set", steps: [tap("#logStart")], after: "#rtPickList .ex-row" },
  { name: "exercise-history", path: `${EXC}#history`, ready: ".hist-row" },
  { name: "exercise-history-empty", path: `${EXC}#history`, ready: "#histEmpty", empty: ["exercise_sessions", "exercise_sets"] },
  { name: "exercise-progress-start", path: `${EXC}#progress`, ready: "#prHint" },
  { name: "exercise-progress", path: `${EXC}#progress`, ready: "#prHint", steps: chooseExercise, after: ".pr-chart" },
  { name: "exercise-library", path: `${EXC}#library`, ready: "#libList .ex-row" },
  { name: "exercise-library-edit", path: `${EXC}#library`, ready: "#libList .ex-row",
    steps: [tap("#libList .ex-row:has-text('Bench press') >> nth=0")], after: "#exOverlay.open" },
  { name: "exercise-routines", path: `${EXC}#library`, ready: "#libList .ex-row", steps: routines, after: "#rtList .ex-row" },
  { name: "exercise-routine-edit", path: `${EXC}#library`, ready: "#libList .ex-row",
    steps: [...routines, tap("#rtList .ex-row >> nth=0")], after: "#rtOverlay.open" },
  { name: "exercise-settings", path: EXC, ready: "#logList .log-set", steps: [tap("#openSettings")] },

  { name: "cycle", path: CYC, ready: "#spiral svg .day", cycle: true },
  { name: "cycle-day", path: CYC, ready: "#spiral svg .day", cycle: true,
    steps: [tap(`#spiral [data-date="${isoDaysAgo(8)}"]`)], after: "#dayOverlay.open" },
  { name: "cycle-details", path: CYC, ready: "#spiral svg .day", cycle: true, steps: [tap("#tabDetails")], after: ".cycle-row" },
  { name: "cycle-empty", path: CYC, ready: "#spiral svg .day", cycle: true, empty: ["cycle_entries"] },
  { name: "cycle-details-empty", path: CYC, ready: "#spiral svg .day", cycle: true, empty: ["cycle_entries"],
    steps: [tap("#tabDetails")], after: "#detailsView .empty" },

  { name: "nutrition-day", path: NUT, ready: ".entry-row" },
  { name: "nutrition-day-empty", path: NUT, ready: ".entries .empty",
    empty: ["nutrition_entries", "nutrition_presets", "nutrition_goals", "nutrition_body_metrics"] },
  { name: "nutrition-manual", path: NUT, ready: ".entry-row", steps: [tap(".add-row .primary")], after: ".sheet-overlay.open" },
  { name: "nutrition-entry-edit", path: NUT, ready: ".entry-row", steps: [tap(".entry-row >> nth=0")], after: ".sheet-overlay.open" },
  { name: "nutrition-foods", path: NUT, ready: ".entry-row", steps: [tap(".all-btn")], after: ".food-row" },
  { name: "nutrition-food-edit", path: NUT, ready: ".entry-row", steps: [tap(".all-btn"), tap(".food-edit >> nth=0")], after: ".sheet-overlay.open" },
  { name: "nutrition-amount", path: NUT, ready: ".entry-row", steps: [tap(".quick-btn >> nth=0")], after: ".sheet-overlay.open .amount-input" },
  { name: "nutrition-settings", path: NUT, ready: ".entry-row", steps: [tap("#openSettings")], after: "#settingsOverlay.open" },
  { name: "nutrition-trends", path: `${NUT}#trends`, ready: "#trendsView .cal-grid" },

  { name: "wachter", path: WAC, ready: ".node-box" },
  { name: "wachter-entry", path: WAC, ready: ".node-box", steps: [tap('.node-box[data-node="1"]')], after: "#overlay.open" },

  { name: "sfdx", path: SFDX, ready: ".tool-card" },
  { name: "sfdx-soql", path: `${SFDX}soql.html`, ready: ".clause" },
  { name: "sfdx-soql-clause", path: `${SFDX}soql.html`, ready: ".clause",
    steps: [tap(".clause .clause-name >> nth=0"), tap(".clause >> nth=0 >> .group-name >> nth=0"), tap(".clause >> nth=0 >> .item-label >> nth=0")],
    after: ".item.selected" },
  { name: "sfdx-soql-popup", path: `${SFDX}soql.html`, ready: ".clause",
    steps: [tap(".clause .clause-name >> nth=0"), tap(".clause >> nth=0 >> .group-name >> nth=0"), tap(".clause >> nth=0 >> .item-info >> nth=0")],
    after: "#popup.open" },
  { name: "sfdx-soql-restrictions", path: `${SFDX}soql.html`, ready: ".clause", steps: [tap("#restrictionsHead")], after: "#restrictionsBody li" },
];

function isoDaysAgo(n) {
  return new Date(Date.parse(`${TODAY}T00:00:00Z`) - n * 86400000).toISOString().slice(0, 10);
}

// Arguments -------------------------------------------------------------------------------------------------------
function args(argv) {
  const out = {
    root: fileURLToPath(new URL("..", import.meta.url)), out: join(tmpdir(), "hub-screenshots"), theme: "default", only: "",
  };
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i].replace(/^--/, "");
    if (key === "compare") { out.compare = [argv[++i], argv[++i]]; if (!out.compare[1]) throw new Error("--compare needs two folders"); }
    else if (key in out && argv[i + 1] !== undefined) out[key] = argv[++i];
    else throw new Error(`Unknown or incomplete argument: ${argv[i]}`);
  }
  return out;
}

// The site --------------------------------------------------------------------------------------------------------
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css",
  ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png",
  ".woff2": "font/woff2",
};
async function serve(root) {
  const server = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (path.endsWith("/")) path += "index.html";
    const file = join(root, path);
    try {
      if (!file.startsWith(root + sep)) throw new Error("outside the root");
      const body = await readFile(file);
      res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { server, url: `http://127.0.0.1:${server.address().port}/` };
}

// The fake Supabase -----------------------------------------------------------------------------------------------
const b64 = (bytes) => Buffer.from(bytes).toString("base64");
const enc = new TextEncoder();

// The cycle rows as the app stores them: the same derivation as shared/cycle-keys.js and tools/cycle/store.js. The
// secret itself is wrapped with the password, and the login page unlocks it the way it does for a real user.
async function cycleData(entries) {
  const secret = new Uint8Array(32).fill(7);
  const salt = new Uint8Array(16).fill(3), iv = new Uint8Array(12).fill(5);
  const iterations = 1000;
  const base = await subtle.importKey("raw", enc.encode(CYCLE_PASSWORD), "PBKDF2", false, ["deriveKey"]);
  const wrapKey = await subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, base,
    { name: "AES-GCM", length: 256 }, false, ["encrypt"]);
  const sealed = new Uint8Array(await subtle.encrypt({ name: "AES-GCM", iv, additionalData: enc.encode(USER_ID) }, wrapKey, secret));
  const keys = [{ user_id: USER_ID, password_salt: b64(salt), iterations, password_wrapped: b64([...iv, ...sealed]) }];

  const hkdf = await subtle.importKey("raw", secret, "HKDF", false, ["deriveKey"]);
  const derive = (info, type, usages) => subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: enc.encode(info) }, hkdf, type, false, usages);
  const entryKey = await derive("cycle/entries/v1", { name: "AES-GCM", length: 256 }, ["encrypt"]);
  const dayKey = await derive("cycle/day-key/v1", { name: "HMAC", hash: "SHA-256", length: 256 }, ["sign"]);
  const rows = await Promise.all(entries.map(async (entry, i) => {
    const day_key = b64(await subtle.sign("HMAC", dayKey, enc.encode(entry.date)));
    const rowIv = new Uint8Array(12);
    rowIv[0] = i + 1;
    const ciphertext = await subtle.encrypt({ name: "AES-GCM", iv: rowIv, additionalData: enc.encode(`${USER_ID}|${day_key}`) },
      entryKey, enc.encode(JSON.stringify(entry)));
    return { day_key, iv: b64(rowIv), ciphertext: b64(ciphertext), updated_at: `${entry.date}T12:00:00.000Z` };
  }));
  return { cycle_keys: keys, cycle_entries: rows };
}

const user = { id: USER_ID, aud: "authenticated", role: "authenticated", email: "sam@example.com", app_metadata: {}, user_metadata: {}, created_at: NOW };
const session = () => {
  const expires_in = 365 * 86400;
  return {
    access_token: "screenshot-access-token", refresh_token: "screenshot-refresh-token", token_type: "bearer",
    expires_in, expires_at: Date.parse(NOW) / 1000 + expires_in, user,
  };
};

// The parts of PostgREST the apps use: filters, order, offset and limit. Selected columns are not narrowed.
function query(rows, params) {
  let out = rows;
  const order = [];
  let offset = 0, limit = Infinity;
  const tests = {
    eq: (a, b) => String(a) === b, lt: (a, b) => a < b, lte: (a, b) => a <= b, gt: (a, b) => a > b, gte: (a, b) => a >= b,
    in: (a, b) => b.slice(1, -1).split(",").map((s) => s.replace(/"/g, "")).includes(String(a)),
  };
  for (const [key, value] of params) {
    if (key === "select" || key === "on_conflict" || key === "columns") continue;
    if (key === "order") { order.push(...value.split(",").map((s) => s.split("."))); continue; }
    if (key === "offset") { offset = Number(value); continue; }
    if (key === "limit") { limit = Number(value); continue; }
    const [op, ...rest] = value.split(".");
    if (!tests[op]) throw new Error(`filter not supported: ${key}=${value}`);
    const keep = (row, column) => tests[op](row[column], rest.join("."));
    const [table, column] = key.split(".");
    // A filter on an embedded table narrows the nested rows and, as with !inner, drops parents left with none.
    out = column
      ? out.map((r) => ({ ...r, [table]: r[table].filter((n) => keep(n, column)) })).filter((r) => r[table].length)
      : out.filter((r) => keep(r, key));
  }
  if (order.length) {
    out = [...out].sort((a, b) => {
      for (const [column, direction] of order) {
        if (a[column] === b[column]) continue;
        return (a[column] < b[column] ? -1 : 1) * (direction === "desc" ? -1 : 1);
      }
      return 0;
    });
  }
  return out.slice(offset, offset + limit);
}

function progress(tables, { p_exercise_ids, p_from, p_to }) {
  const out = [];
  for (const s of [...tables.exercise_sessions].sort((a, b) => a.entry_date.localeCompare(b.entry_date))) {
    if (s.entry_date < p_from || s.entry_date > p_to) continue;
    for (const id of p_exercise_ids) {
      const sets = s.exercise_sets.filter((x) => x.exercise_id === id && !x.is_warmup);
      if (!sets.length) continue;
      const max = (k) => sets.reduce((m, x) => (x[k] == null ? m : Math.max(m ?? 0, x[k])), null);
      out.push({
        entry_date: s.entry_date, exercise_id: id, top_weight: max("weight"),
        volume: sets.reduce((n, x) => n + (x.reps ?? 0) * (x.weight ?? 1), 0),
        max_duration_sec: max("duration_sec"), total_distance_m: sets.reduce((n, x) => n + (x.distance_m ?? 0), 0) || null,
      });
    }
  }
  return out;
}

function answer(tables, request) {
  const url = new URL(request.url());
  const method = request.method();
  const [, area, version, name, fn] = url.pathname.split("/");
  const json = (body, status = 200) => ({ status, contentType: "application/json", body: JSON.stringify(body) });
  if (method === "OPTIONS") return { status: 204 };
  if (area === "auth" && version === "v1") {
    if (name === "token") return json(session());
    if (name === "user") return json(user);
    if (name === "logout") return { status: 204 };
  }
  if (area === "functions") return json({ sent: 0 });
  if (area === "rest" && name === "rpc") {
    if (fn === "exercise_progress") return json(progress(tables, request.postDataJSON()));
    return json(null);
  }
  if (area === "rest" && tables[name]) {
    if (method !== "GET" && method !== "HEAD") return json([], 201);
    const rows = query(tables[name], url.searchParams);
    if (!(request.headers().accept ?? "").includes("vnd.pgrst.object")) return json(rows);
    return rows.length ? json(rows[0]) : json({ code: "PGRST116", message: "no rows", details: "The result contains 0 rows" }, 406);
  }
  throw new Error(`no sample answer for ${method} ${url.pathname}`);
}

// Shooting --------------------------------------------------------------------------------------------------------
const STILL = "*, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; caret-color: transparent !important; }";

async function shoot(browser, site, screen, data, options) {
  const context = await browser.newContext({
    viewport: VIEWPORT, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: "en-US", timezoneId: "UTC",
    colorScheme: "dark", reducedMotion: "reduce", serviceWorkers: "block",
  });
  try {
    const supabaseHost = new URL(data.supabaseUrl).host;
    const tables = { ...data.tables };
    for (const name of screen.empty ?? []) tables[name] = [];
    if (screen.oldPassword) tables.cycle_keys = [{ ...tables.cycle_keys[0], password_wrapped: b64(new Uint8Array(60)) }];

    const page = await context.newPage();
    page.setDefaultTimeout(TIMEOUT);
    const problems = [];
    let inflight = 0, lastActivity = Date.now();
    const activity = (by) => { inflight += by; lastActivity = Date.now(); };
    page.on("request", () => activity(1));
    page.on("requestfinished", () => activity(-1));
    page.on("requestfailed", () => activity(-1));
    page.on("pageerror", (e) => problems.push(`JavaScript error: ${e.stack ?? e.message}`));
    page.on("response", (r) => { if (r.url().startsWith(site) && r.status() >= 400) problems.push(`${r.status()} for ${r.url()}`); });

    await context.route("**/*", async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      if (request.url().startsWith(site)) return route.continue();
      if (/(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.host)) return route.continue(); // a theme's web font
      if (url.host !== supabaseHost) { problems.push(`request to another host: ${url.host}`); return route.abort(); }
      try {
        const reply = answer(tables, request);
        await route.fulfill({ ...reply, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
      } catch (e) {
        problems.push(e.message);
        await route.abort();
      }
    });

    await page.clock.setFixedTime(new Date(NOW));
    const signedIn = screen.session !== false && !screen.cycle;
    await context.addInitScript(({ key, saved, theme, outbox, still }) => {
      if (saved) localStorage.setItem(key, saved);
      if (theme) localStorage.setItem("hub.theme", theme);
      if (outbox) localStorage.setItem(outbox.key, outbox.value);
      addEventListener("DOMContentLoaded", () => {
        const style = document.createElement("style");
        style.textContent = still;
        document.head.append(style);
      });
    }, {
      key: data.storageKey,
      saved: signedIn ? JSON.stringify(session()) : null,
      theme: options.theme === "default" ? null : options.theme,
      outbox: screen.failed ? {
        key: `hub.outbox.v1.${USER_ID}`,
        value: JSON.stringify({ queue: [], failed: [{ id: "1", app: "expenses", label: `${TODAY} · Food · 12.5 USD`, error: "new row violates row-level security policy" }] }),
      } : null,
      still: STILL,
    });

    // Cycle keys live in IndexedDB, so sign in on the login page, which unlocks and stores them.
    if (screen.cycle) {
      await page.goto(`${site}login.html`);
      await page.locator("#email").fill("sam@example.com");
      await page.locator("#password").fill(CYCLE_PASSWORD);
      await page.locator("#submit").click();
      await page.waitForURL(`${site}index.html`);
      await page.locator("#grid .tile").first().waitFor();
      await page.waitForLoadState("networkidle"); // the hub may still be saving a chosen theme
    }

    const settle = async () => {
      const end = Date.now() + TIMEOUT;
      while (inflight > 0 || Date.now() - lastActivity < 300) {
        if (Date.now() > end) throw new Error("requests never stopped");
        await page.waitForTimeout(50);
      }
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      });
    };
    const see = async (selector) => {
      try {
        await page.locator(selector).first().waitFor({ state: "visible" });
      } catch {
        const status = await page.evaluate(() => document.querySelector("#status:not([hidden])")?.textContent ?? "");
        throw new Error(`"${selector}" never appeared${status ? `; the page still says "${status}"` : ""}`);
      }
    };

    try {
      await page.goto(`${site}${screen.path}`);
      await see(screen.ready);
      await settle();
      for (const [action, selector, value] of screen.steps ?? []) {
        await see(selector);
        const target = page.locator(selector).first();
        // A scripted click leaves no pointer behind, so no hover style ends up in the picture.
        if (action === "tap") await target.evaluate((el) => (el instanceof HTMLElement ? el.click() : el.dispatchEvent(new MouseEvent("click", { bubbles: true }))));
        else if (action === "type") await target.fill(value);
        else await target.selectOption(value);
        await settle();
      }
      if (screen.after) { await see(screen.after); await settle(); }
    } catch (e) {
      problems.push(e.message);
    }
    if (problems.length) throw new Error(problems.join("\n  "));

    const files = [];
    const save = async (suffix, fullPage) => {
      const file = `${screen.name}${suffix}.png`;
      await page.screenshot({ path: join(options.out, file), fullPage, animations: "disabled", caret: "hide" });
      files.push(file);
    };
    const overlay = await page.locator(".overlay.open").count() > 0;
    await save("", !overlay);
    // Panels and lists that scroll inside the screen: one more picture with them at the end.
    const scrolled = await page.evaluate((inOverlay) => {
      let found = false;
      for (const el of document.querySelectorAll(inOverlay ? ".overlay.open *" : "body *")) {
        const style = getComputedStyle(el);
        const scrolls = (overflow) => overflow === "auto" || overflow === "scroll";
        if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || el.tagName === "TEXTAREA") continue;
        if (scrolls(style.overflowY) && el.scrollHeight > el.clientHeight + 8) { el.scrollTop = el.scrollHeight; found = true; }
        if (scrolls(style.overflowX) && el.scrollWidth > el.clientWidth + 8) { el.scrollLeft = el.scrollWidth; found = true; }
      }
      return found;
    }, overlay);
    if (scrolled) { await settle(); await save("-end", !overlay); }
    if (problems.length) throw new Error(problems.join("\n  "));
    return files;
  } finally {
    await context.close();
  }
}

async function run(options) {
  const root = resolve(options.root);
  options.out = resolve(options.out);
  const apps = JSON.parse(await readFile(join(root, "tools.json"), "utf8")).map((tool) => tool.id);
  for (const app of apps) {
    if (!SCREENS.some((s) => s.path.startsWith(`tools/${app}/`))) throw new Error(`tools.json has "${app}" but no screen covers it`);
  }
  const supabaseUrl = /SUPABASE_URL = "([^"]+)"/.exec(await readFile(join(root, "auth.js"), "utf8"))?.[1];
  if (!supabaseUrl) throw new Error("SUPABASE_URL not found in auth.js");
  const data = {
    supabaseUrl,
    storageKey: `sb-${new URL(supabaseUrl).host.split(".")[0]}-auth-token`,
    tables: { ...sampleTables(TODAY, apps), ...await cycleData(cycleEntries(TODAY)) },
  };

  await mkdir(options.out, { recursive: true });
  const previous = await readFile(join(options.out, MANIFEST), "utf8").catch(() => "");
  for (const file of previous.split("\n").filter(Boolean)) await rm(join(options.out, file), { force: true });

  const { server, url } = await serve(root);
  const browser = await chromium.launch();
  const written = [], failures = [];
  try {
    for (const screen of SCREENS.filter((s) => s.name.includes(options.only))) {
      try {
        written.push(...await shoot(browser, url, screen, data, options));
      } catch (e) {
        failures.push(screen.name);
        console.error(`FAILED ${screen.name}\n  ${e.message}`);
      }
    }
  } finally {
    await browser.close();
    server.close();
  }
  await writeFile(join(options.out, MANIFEST), `${written.join("\n")}\n`);
  console.log(`${written.length} screenshots in ${options.out}`);
  if (failures.length) throw new Error(`${failures.length} screens failed: ${failures.join(", ")}`);
}

// Comparing -------------------------------------------------------------------------------------------------------
async function compare([a, b]) {
  const list = async (dir) => (await readdir(dir)).filter((f) => f.endsWith(".png"));
  const [inA, inB] = await Promise.all([list(a), list(b)]);
  if (!inA.length && !inB.length) throw new Error("no images in either folder");
  const names = [...new Set([...inA, ...inB])].sort();
  const browser = await chromium.launch();
  let differing = 0;
  try {
    const page = await browser.newPage();
    for (const name of names) {
      let note = "";
      if (!inA.includes(name)) note = `only in ${b}`;
      else if (!inB.includes(name)) note = `only in ${a}`;
      else {
        const [x, y] = await Promise.all([readFile(join(a, name)), readFile(join(b, name))]);
        if (!x.equals(y)) {
          note = await page.evaluate(async (images) => {
            const [p, q] = await Promise.all(images.map(async (text) => {
              const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${text}`)).blob());
              const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
              const pen = canvas.getContext("2d");
              pen.drawImage(bitmap, 0, 0);
              return pen.getImageData(0, 0, bitmap.width, bitmap.height);
            }));
            if (p.width !== q.width || p.height !== q.height) return `size ${p.width}x${p.height} -> ${q.width}x${q.height}`;
            let count = 0, left = p.width, top = p.height, right = 0, bottom = 0;
            for (let i = 0; i < p.data.length; i += 4) {
              if ([0, 1, 2, 3].every((k) => p.data[i + k] === q.data[i + k])) continue;
              const px = (i / 4) % p.width, py = Math.floor(i / 4 / p.width);
              count++;
              left = Math.min(left, px); right = Math.max(right, px);
              top = Math.min(top, py); bottom = Math.max(bottom, py);
            }
            return count ? `${count} pixels differ, within x ${left}-${right}, y ${top}-${bottom}` : "";
          }, [x.toString("base64"), y.toString("base64")]);
        }
      }
      if (note) { differing++; console.log(`${name}: ${note}`); }
    }
  } finally {
    await browser.close();
  }
  console.log(`${names.length} images, ${differing} differ`);
  if (differing) process.exitCode = 1;
}

try {
  const options = args(process.argv.slice(2));
  await (options.compare ? compare(options.compare) : run(options));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
