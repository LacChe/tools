// Expenses page, Records view: the add form, the paged list, editing and Settings. Loads reports.js the first
// time Reports is opened. The rules are in logic.js.
import { sb, requireAuth } from "../../auth.js";
import { openData } from "../../shared/data.js?v=3";
import { today } from "../../shared/dates.js";
import { fmt, money, catColor } from "./common.js";
import { t, applyStatic, catName, curName } from "./i18n.js";
import { parseAmount, pickCurrency, groupByDay, daySums, isFutureDate, isZero } from "./logic.js?v=2";

applyStatic();
const { cache, outbox, hasAccess, save } = openData(await requireAuth());
const $ = (id) => document.getElementById(id);
const status = $("status");

const fail = (msg) => {
  status.textContent = t("loadFail", { msg });
  throw new Error("load failed");
};

// Paging: newest first, PAGE rows at a time. `before` is the strict date bound for the next fetch.
const PAGE = 80;
let before = null;
let hasMore = true;
let loading = false;
const fetchEntries = (bound) => {
  let q = sb.from("expenses_entries").select("*")
    .order("entry_date", { ascending: false }).order("id", { ascending: false }).limit(PAGE);
  if (bound) q = q.lt("entry_date", bound);
  return q;
};
// Keeps only whole days: when a page is full, its last day may be cut off, so drop it and fetch it next time.
const pageOf = (data) => {
  if (data.length < PAGE) return { entries: data, before: null, hasMore: false };
  const lastDate = data[data.length - 1].entry_date;
  const kept = data.filter((r) => r.entry_date > lastDate);
  if (!kept.length) return { entries: data, before: lastDate, hasMore: true }; // one day filled a whole page (not expected)
  return { entries: kept, before: kept[kept.length - 1].entry_date, hasMore: true };
};

// The lists and the newest page are kept on this device too, so they show before the server answers.
const COPY = "expenses.data.start";
const fetchStart = async () => {
  const [cat, cur, set, ent] = await Promise.all([
    sb.from("expenses_categories").select("*").order("sort_order"),
    sb.from("expenses_currencies").select("*").order("sort_order"),
    sb.from("expenses_settings").select("default_currency").maybeSingle(),
    fetchEntries(null),
  ]);
  for (const r of [cat, cur, set, ent]) if (r.error) throw new Error(r.error.message);
  return { categories: cat.data, currencies: cur.data, currency: set.data?.default_currency ?? null, ...pageOf(ent.data) };
};

let categories = [], currencies = [], catBySlug = new Map(), catOrder = new Map();
let entries = [], defaultCurrency = null;
const lab = (slug) => (catBySlug.has(slug) ? catName(catBySlug.get(slug)) : slug);
const use = (data) => {
  ({ categories, currencies, entries, before, hasMore } = data);
  catBySlug = new Map(categories.map((c) => [c.slug, c]));
  catOrder = new Map(categories.map((c) => [c.slug, c.sort_order]));
};
// After the server saved a change, keep what is on screen (at most one page of it).
const remember = () => cache.put(COPY, {
  categories, currencies, currency: defaultCurrency,
  ...(entries.length > PAGE ? pageOf(entries.slice(0, PAGE)) : { entries, before, hasMore }),
});

let onData = use; // replaced below, once the page can draw
let drawn = false;
const loadingStart = cache.cached(COPY, fetchStart, (data) => { drawn = true; onData(data); }).then(() => null, (e) => e);
try {
  if (!await hasAccess("expenses")) {
    status.textContent = t("noAccess");
    throw new Error("no access");
  }
} catch (e) {
  if (e.message === "no access") throw e;
  fail(e.message);
}
const failed = drawn ? null : await loadingStart;
if (failed) fail(failed.message);

status.remove();
$("app").hidden = false;

// Records / Reports switch: both views are in this page, so toggling is instant (no navigation).
const showView = (view) => {
  const reports = view === "reports";
  $("recordsView").hidden = reports;
  $("reportsView").hidden = !reports;
  $("tabRecords").setAttribute("aria-pressed", String(!reports));
  $("tabReports").setAttribute("aria-pressed", String(reports));
  // Reports loads the first time it is opened. It can only measure itself once visible.
  if (reports) import("./reports.js?v=9").then(() => document.dispatchEvent(new Event("expenses:view")));
  try { history.replaceState(null, "", reports ? "#reports" : location.pathname + location.search); } catch { /* ignore */ }
};
$("tabRecords").addEventListener("click", () => showView("records"));
$("tabReports").addEventListener("click", () => showView("reports"));
showView(location.hash === "#reports" ? "reports" : "records");
const changed = () => document.dispatchEvent(new Event("expenses:changed"));

const fill = (select, items, value, label) => {
  for (const it of items) {
    const o = document.createElement("option");
    o.value = it[value];
    o.textContent = label(it);
    select.append(o);
  }
};
// (Re)builds the option lists in the current language, keeping what is selected.
const fillSelects = () => {
  const keep = ["fCategory", "fCurrency", "sCurrency"].map((id) => $(id).value);
  const placeholder = $("fCategory").querySelector("option[disabled]");
  $("fCategory").replaceChildren(placeholder);
  $("fCurrency").replaceChildren();
  $("sCurrency").replaceChildren();
  fill($("fCategory"), categories, "slug", catName);
  fill($("fCurrency"), currencies, "code", (c) => c.code);
  fill($("sCurrency"), currencies, "code", (c) => `${c.code} – ${curName(c)}`);
  ["fCategory", "fCurrency", "sCurrency"].forEach((id, i) => { $(id).value = keep[i]; });
};
$("fDate").value = today();
$("fDate").max = today();
// List ------------------------------------------------------------------
const render = () => {
  const list = $("list");
  list.replaceChildren();
  if (!entries.length) {
    const p = document.createElement("p");
    p.className = "empty";
    p.textContent = t("noEntries");
    list.append(p);
    return;
  }
  for (const { date, rows } of groupByDay(entries, catOrder)) {
    const [y, m, d] = date.split("-").map(Number);
    const section = document.createElement("section");
    section.className = "day";

    const h = document.createElement("h2");
    h.className = "day-header";
    const label = document.createElement("span");
    label.className = "day-label";
    label.textContent = `${date} · ${t("weekdays")[new Date(y, m - 1, d).getDay()]}`;
    const sums = document.createElement("span");
    sums.className = "day-sums";
    // Per currency: ratios across currencies would be meaningless.
    for (const { currency, net, segs, absSum } of daySums(rows)) {
      const sum = document.createElement("span");
      sum.className = "day-sum";
      if (absSum > 0) {
        const bar = document.createElement("span");
        bar.className = "day-bar";
        bar.setAttribute("role", "img");
        bar.setAttribute("aria-label", segs.map(([c, v]) => `${lab(c)} ${money(v, currency)}`).join(", "));
        for (const [c, v] of segs) {
          const seg = document.createElement("span");
          seg.className = v < 0 ? "day-seg neg" : "day-seg";
          seg.style.flexGrow = String((Math.abs(v) / absSum) * 100);
          seg.style.setProperty("--cat", catColor(c));
          seg.title = `${lab(c)}: ${money(v, currency)}`;
          bar.append(seg);
        }
        sum.append(bar);
      }
      const amt = document.createElement("span");
      amt.className = "day-amt";
      amt.textContent = money(net, currency);
      sum.append(amt);
      sums.append(sum);
    }
    h.append(label, sums);
    section.append(h);
    for (const e of rows) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "row";
      b.style.setProperty("--cat", catColor(e.category));
      const l = document.createElement("span");
      l.textContent = lab(e.category);
      const r = document.createElement("span");
      r.className = "amt";
      r.textContent = fmt(e.amount);
      const c = document.createElement("span");
      c.className = "cur";
      c.textContent = e.currency;
      r.append(c);
      b.append(l, r);
      b.addEventListener("click", () => openEdit(e));
      section.append(b);
    }
    list.append(section);
  }
};

// Footer under the list: loading / retry / end-of-list message, and the trigger for loading more.
const listEnd = $("listEnd");
const updateEnd = () => {
  listEnd.classList.remove("retry");
  listEnd.onclick = null;
  if (!entries.length) listEnd.textContent = "";
  else if (hasMore) listEnd.textContent = loading ? t("loading") : "";
  else listEnd.textContent = t("end");
};
const io = new IntersectionObserver((hits) => {
  if (hits.some((h) => h.isIntersecting)) loadMore();
}, { rootMargin: "400px 0px" });
// Re-observing makes the observer report again, so a short list keeps loading until it fills the screen.
const recheck = () => { io.unobserve(listEnd); io.observe(listEnd); };

const loadMore = async () => {
  if (loading || !hasMore) return;
  loading = true;
  updateEnd();
  const { data, error } = await fetchEntries(before);
  loading = false;
  if (error) {
    listEnd.textContent = t("moreFail");
    listEnd.classList.add("retry");
    listEnd.onclick = loadMore;
    return;
  }
  const seen = new Set(entries.map((e) => e.id));
  const page = pageOf(data);
  before = page.before ?? before;
  hasMore = page.hasMore;
  entries = entries.concat(page.entries.filter((r) => !seen.has(r.id)));
  render();
  updateEnd();
  recheck();
};

// Start over from the newest page (fallback when a save returns something unexpected).
const resetAndLoad = async () => {
  const { data, error } = await fetchEntries(null);
  if (error) { $("formError").textContent = error.message; return; }
  ({ entries, before, hasMore } = pageOf(data));
  render();
  updateEnd();
  recheck();
};

// Local updates after a save: no refetch, so already-loaded older pages stay put.
const applyUpsert = (row) => {
  if (!row || row.id == null) return resetAndLoad();
  const i = entries.findIndex((e) => e.id === row.id);
  if (i >= 0) entries[i] = row;
  else if (!hasMore || before === null || row.entry_date >= before) entries.push(row);
  // else: older than what is loaded; it shows up when the user scrolls to it.
  render();
  updateEnd();
};

// Draws the saved copy, and again when the server's answer differs.
onData = (data) => {
  const picked = $("fCurrency").value;
  const unchanged = !picked || picked === defaultCurrency;
  use(data);
  defaultCurrency = pickCurrency(data.currency, currencies);
  fillSelects();
  if (unchanged) $("fCurrency").value = defaultCurrency;
  render();
  updateEnd();
  recheck();
};
if (drawn) onData(cache.read(COPY) ?? { categories, currencies, entries, before, hasMore, currency: defaultCurrency });

// Overlays --------------------------------------------------------------
const open = (o) => o.classList.add("open");
const closeAll = () => document.querySelectorAll(".overlay.open").forEach((o) => o.classList.remove("open"));
document.querySelectorAll(".overlay").forEach((o) => {
  o.addEventListener("click", (e) => { if (e.target === o) closeAll(); });
  o.querySelector("[data-close]").addEventListener("click", closeAll);
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAll(); });

// Add -------------------------------------------------------------------
let okTimer;
$("addForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const err = $("formError");
  const ok = $("formOk");
  err.textContent = "";
  ok.textContent = "";
  const category = $("fCategory").value;
  if (!category) { err.textContent = t("chooseType"); return; }
  if (isFutureDate($("fDate").value, today())) { err.textContent = t("futureDate"); return; }
  const a = parseAmount($("fAmount").value);
  if (a.error) { err.textContent = t(a.error); return; }
  const currency = $("fCurrency").value;
  const entry_date = $("fDate").value;
  const label = `${entry_date} · ${lab(category)} · ${fmt(a.value)} ${currency}`;
  save({ app: "expenses", label, op: "rpc", fn: "expenses_add_entry_once",
    args: { p_client_id: crypto.randomUUID(), p_entry_date: entry_date, p_category: category, p_currency: currency, p_amount: a.value } });
  // Shown now: it adds to the row of that day, type and currency, or becomes a new one.
  const same = entries.find((x) => x.entry_date === entry_date && x.category === category && x.currency === currency);
  if (same) {
    same.amount = Number(same.amount) + a.value;
    if (isZero(same.amount)) entries = entries.filter((x) => x !== same);
  } else if (!hasMore || before === null || entry_date >= before) entries.push({ id: null, entry_date, category, currency, amount: a.value });
  $("fAmount").value = "";
  ok.textContent = t("added", { amt: fmt(a.value), cur: currency, cat: lab(category) });
  clearTimeout(okTimer);
  okTimer = setTimeout(() => { ok.textContent = ""; }, 3000);
  render();
  updateEnd();
  changed();
});

// The server has every waiting change: its own totals and numbers replace what was worked out here.
document.addEventListener("outbox:sent", () => { if (!outbox.pending().length) resetAndLoad().then(remember); });

// Edit ------------------------------------------------------------------
let editing = null;
let delTimer;
const resetDelete = () => {
  clearTimeout(delTimer);
  $("deleteBtn").textContent = t("delete");
  $("deleteBtn").dataset.armed = "";
};
const openEdit = (e) => {
  if (e.id == null) return; // not saved yet: it can be changed once it is
  editing = e;
  resetDelete();
  $("editError").textContent = "";
  $("editInfo").textContent = `${e.entry_date} · ${lab(e.category)} · ${e.currency}`;
  $("eAmount").value = fmt(e.amount);
  open($("editOverlay"));
};
// Reports asks to edit one of its entries; reuse the loaded record when there is one so both views stay in sync.
document.addEventListener("expenses:edit", (ev) => openEdit(entries.find((x) => x.id === ev.detail.id) ?? ev.detail));
$("editForm").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const err = $("editError");
  err.textContent = "";
  const a = parseAmount($("eAmount").value, { allowZero: true });
  if (a.error) { err.textContent = t(a.error); return; }
  const id = editing.id;
  save({ app: "expenses", label: `${editing.entry_date} · ${lab(editing.category)} · ${a.value}`,
    ...(a.value === 0 ? { op: "delete", table: "expenses_entries", match: { id } } : { op: "update", table: "expenses_entries", values: { amount: a.value }, match: { id } }) });
  closeAll();
  if (a.value === 0) entries = entries.filter((x) => x.id !== editing.id);
  editing.amount = a.value;
  const shown = entries.find((x) => x.id === editing.id); // a refresh may have replaced the list
  if (shown) shown.amount = a.value;
  remember();
  render();
  updateEnd();
  changed();
});
$("deleteBtn").addEventListener("click", () => {
  const btn = $("deleteBtn");
  if (!btn.dataset.armed) {
    btn.dataset.armed = "1";
    btn.textContent = t("deleteArm");
    delTimer = setTimeout(resetDelete, 4000);
    return;
  }
  resetDelete();
  save({ app: "expenses", label: `${editing.entry_date} · × ${lab(editing.category)}`, op: "delete", table: "expenses_entries", match: { id: editing.id } });
  closeAll();
  entries = entries.filter((x) => x.id !== editing.id);
  remember();
  render();
  updateEnd();
  changed();
});

// Settings --------------------------------------------------------------
$("openSettings").addEventListener("click", () => {
  $("settingsError").textContent = "";
  $("sCurrency").value = defaultCurrency;
  open($("settingsOverlay"));
});
$("settingsForm").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const next = $("sCurrency").value;
  save({ app: "expenses", label: next, op: "upsert", table: "expenses_settings", values: { default_currency: next }, onConflict: "user_id" });
  if ($("fCurrency").value === defaultCurrency) $("fCurrency").value = next;
  defaultCurrency = next;
  remember();
  closeAll();
  const ok = $("formOk");
  ok.textContent = t("defaultSet", { cur: next });
  clearTimeout(okTimer);
  okTimer = setTimeout(() => { ok.textContent = ""; }, 3000);
});

