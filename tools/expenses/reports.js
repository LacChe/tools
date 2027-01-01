// Expenses page, Reports view: the donut, the list by type and the trend bars for a date range.
// The figures are worked out in logic.js; editing an entry is handed back to app.js.
import { sb, requireAuth } from "../../auth.js";
import { pad, localISO, parseISO } from "../../shared/dates.js";
import { money, catColor } from "./common.js";
import { t, catName } from "./i18n.js";
import { pickCurrency, defaultRange, reportTotals } from "./logic.js?v=2";

await requireAuth();
const $ = (id) => document.getElementById(id);

// app.js owns the page status line and un-hides the page; this module only fills the Reports view.
const fail = (msg) => {
  $("reportError").textContent = t("loadFail", { msg });
  throw new Error("load failed");
};

const [cat, cur, set] = await Promise.all([
  sb.from("expenses_categories").select("*").order("sort_order"),
  sb.from("expenses_currencies").select("*").order("sort_order"),
  sb.from("expenses_settings").select("default_currency").maybeSingle(),
]);
for (const r of [cat, cur, set]) if (r.error) fail(r.error.message);
if (!cat.data.length) throw new Error("no access"); // app.js shows the message

const currencies = cur.data;
const catBySlug = new Map(cat.data.map((c) => [c.slug, c]));
const lab = (slug) => (catBySlug.has(slug) ? catName(catBySlug.get(slug)) : slug);
const catOrder = new Map(cat.data.map((c) => [c.slug, c.sort_order]));
const defaultCurrency = pickCurrency(set.data?.default_currency, currencies);

for (const c of currencies) {
  const o = document.createElement("option");
  o.value = c.code;
  o.textContent = c.code;
  $("rCurrency").append(o);
}
$("rCurrency").value = defaultCurrency;
const range = defaultRange(new Date());
$("rTo").value = range.to;
$("rFrom").value = range.from;

// Data ------------------------------------------------------------------
// The API returns at most 1000 rows per request, so read the range in pages.
const fetchRange = async (from, to, currency) => {
  const out = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await sb.from("expenses_entries").select("id,entry_date,category,amount")
      .gte("entry_date", from).lte("entry_date", to).eq("currency", currency)
      .order("entry_date").order("id").range(i, i + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
};

// Drawing ---------------------------------------------------------------
const SVG = "http://www.w3.org/2000/svg";
const R = 48;
const C = 2 * Math.PI * R;
let view = null; // what is on screen: nets, absSum, net, currency
let selected = null;

const pctText = (p) => (p >= 10 ? `${Math.round(p)}%` : `${Math.round(p * 10) / 10}%`);

const paintSelection = () => {
  if (!view) return;
  for (const el of document.querySelectorAll("#donut [data-slug]")) {
    el.classList.toggle("dim", Boolean(selected) && el.dataset.slug !== selected);
  }
  // List: only the selected type stays, with that type's individual entries under it.
  $("typeList").querySelector(".detail")?.remove();
  for (const el of $("typeList").querySelectorAll(":scope > .row")) {
    el.hidden = Boolean(selected) && el.dataset.slug !== selected;
  }
  const selRow = selected && [...$("typeList").children].find((el) => el.dataset.slug === selected);
  if (selRow) selRow.after(drawDetail(selected));
  const v = selected ? view.nets.get(selected) : undefined;
  if (selected && v !== undefined) {
    $("donutAmt").textContent = money(v, view.currency);
    $("donutSub").textContent = lab(selected) +
      (view.absSum > 0 ? ` · ${pctText((Math.abs(v) / view.absSum) * 100)}` : "");
  } else {
    $("donutAmt").textContent = money(view.net, view.currency);
    $("donutSub").textContent = "";
  }
};
const drawDetail = (slug) => {
  const box = document.createElement("div");
  box.className = "detail";
  const mine = view.rows.filter((r) => r.category === slug)
    .sort((a, b) => b.entry_date.localeCompare(a.entry_date) || String(b.id).localeCompare(String(a.id)));
  for (const r of mine) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "row detail-row";
    b.style.setProperty("--cat", catColor(slug));
    const d = document.createElement("span");
    d.textContent = r.entry_date;
    const a = document.createElement("span");
    a.className = "amt";
    a.textContent = money(r.amount, view.currency);
    b.append(d, a);
    // app.js owns the edit dialog; it listens for this event.
    b.addEventListener("click", () => document.dispatchEvent(new CustomEvent("expenses:edit", {
      detail: { id: r.id, entry_date: r.entry_date, category: r.category, amount: r.amount, currency: view.currency },
    })));
    box.append(b);
  }
  return box;
};
const select = (slug) => { selected = selected === slug ? null : slug; paintSelection(); };

// A thin rim with dust drifting outward along one slice, for a theme that sets --expenses-glow-dots (dots per unit of
// slice length) above 0.
const glow = (slug, negative, start, len, dots) => {
  const g = document.createElementNS(SVG, "g");
  g.setAttribute("class", negative ? "donut-glow neg" : "donut-glow");
  g.dataset.slug = slug;
  g.style.color = catColor(slug);
  const at = (r, along) => {
    const a = along / R - Math.PI / 2;
    return [(60 + r * Math.cos(a)).toFixed(2), (60 + r * Math.sin(a)).toFixed(2)];
  };
  const rim = document.createElementNS(SVG, "path");
  const full = Math.min(len, C - 0.01);
  rim.setAttribute("d", `M${at(R, start)} A${R} ${R} 0 ${full > C / 2 ? 1 : 0} 1 ${at(R, start + full)}`);
  g.append(rim);
  const noise = (x) => Math.abs(Math.sin(x) * 43758.5453) % 1; // repeatable, without a visible pattern
  for (let i = 0, n = Math.ceil(len * dots); i < n; i += 1) {
    const spread = noise(start + i * 12.9898) ** 2; // repeatable scatter, densest at the rim
    const [cx, cy] = at(R + 0.8 + spread * 9, start + noise(start + i * 78.233) * len);
    const dot = document.createElementNS(SVG, "circle");
    dot.setAttribute("cx", cx);
    dot.setAttribute("cy", cy);
    dot.setAttribute("r", "0.45");
    dot.setAttribute("opacity", (1 - spread * 0.8).toFixed(2));
    g.append(dot);
  }
  return g;
};

const drawDonut = (slices, absSum) => {
  const svg = $("donut");
  svg.replaceChildren();
  const track = document.createElementNS(SVG, "circle");
  track.setAttribute("class", "donut-track");
  track.setAttribute("cx", "60");
  track.setAttribute("cy", "60");
  track.setAttribute("r", String(R));
  track.setAttribute("fill", "none");
  track.style.stroke = "var(--surface)";
  svg.append(track);
  // Gap between slices: exactly 1 screen pixel (viewBox is 120 units wide).
  const px = 120 / (svg.getBoundingClientRect().width || 120);
  const gap = slices.length > 1 ? px : 0;
  const dots = parseFloat(getComputedStyle(svg).getPropertyValue("--expenses-glow-dots")) || 0;
  let acc = 0;
  for (const [slug, v] of slices) {
    const len = (Math.abs(v) / absSum) * C;
    const c = document.createElementNS(SVG, "circle");
    c.setAttribute("class", v < 0 ? "donut-slice neg" : "donut-slice");
    c.setAttribute("cx", "60");
    c.setAttribute("cy", "60");
    c.setAttribute("r", String(R));
    c.setAttribute("fill", "none");
    c.setAttribute("transform", "rotate(-90 60 60)");
    c.setAttribute("stroke-dasharray", `${Math.max(len - gap, 0.01)} ${C}`);
    c.setAttribute("stroke-dashoffset", String(-acc));
    c.style.stroke = catColor(slug);
    c.dataset.slug = slug;
    c.addEventListener("click", () => select(slug));
    svg.append(c);
    if (dots > 0) svg.append(glow(slug, v < 0, acc, Math.max(len - gap, 0.01), dots));
    acc += len;
  }
};

const drawList = (slices, absSum, currency) => {
  const list = $("typeList");
  list.replaceChildren();
  for (const [slug, v] of slices) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "row";
    b.dataset.slug = slug;
    b.style.setProperty("--cat", catColor(slug));
    const l = document.createElement("span");
    l.textContent = lab(slug);
    const r = document.createElement("span");
    r.className = "amt";
    if (absSum > 0) {
      const p = document.createElement("span");
      p.className = "pct";
      p.textContent = pctText((Math.abs(v) / absSum) * 100);
      r.append(p);
    }
    r.append(document.createTextNode(money(v, currency)));
    b.append(l, r);
    b.addEventListener("click", () => select(slug));
    list.append(b);
  }
};

// Trend strip: one stacked bar per day, week or month, depending on how long the range is.
const unitFor = (days) => (days <= 62 ? "day" : days <= 400 ? "week" : "month");
const keyOf = (dateStr, unit) => {
  if (unit === "day") return dateStr;
  if (unit === "month") return dateStr.slice(0, 7);
  const d = parseISO(dateStr);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
  return localISO(d);
};
const nextKey = (key, unit) => {
  if (unit === "month") {
    const [y, m] = key.split("-").map(Number);
    const d = new Date(y, m, 1);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  }
  const d = parseISO(key);
  d.setDate(d.getDate() + (unit === "week" ? 7 : 1));
  return localISO(d);
};

const drawTrend = (rows, from, to, currency) => {
  const days = Math.round((parseISO(to) - parseISO(from)) / 86400000) + 1;
  const unit = unitFor(days);
  const keys = [];
  for (let k = keyOf(from, unit), end = keyOf(to, unit); k <= end; k = nextKey(k, unit)) keys.push(k);
  const buckets = new Map(keys.map((k) => [k, new Map()]));
  for (const r of rows) {
    const b = buckets.get(keyOf(r.entry_date, unit));
    if (b) b.set(r.category, (b.get(r.category) ?? 0) + Number(r.amount));
  }
  const bars = keys.map((k) => {
    const parts = [...buckets.get(k)].filter(([, v]) => v > 0)
      .sort((a, b) => (catOrder.get(a[0]) ?? 0) - (catOrder.get(b[0]) ?? 0));
    return { key: k, parts, total: parts.reduce((a, [, v]) => a + v, 0) };
  });
  const max = Math.max(...bars.map((b) => b.total), 0);
  const trend = $("trend");
  trend.replaceChildren();
  for (const b of bars) {
    const cell = document.createElement("div");
    cell.className = "tcell";
    cell.title = `${unit === "week" ? t("weekOf") : ""}${b.key}: ${money(b.total, currency)}`;
    if (max > 0 && b.total > 0) {
      const bar = document.createElement("div");
      bar.className = "tbar";
      bar.style.height = `${(b.total / max) * 100}%`;
      for (const [slug, v] of b.parts) {
        const seg = document.createElement("span");
        seg.className = "tseg";
        seg.style.flexGrow = String(v);
        seg.style.setProperty("--cat", catColor(slug));
        bar.append(seg);
      }
      cell.append(bar);
    }
    trend.append(cell);
  }
  $("trendTitle").textContent = t(unit === "day" ? "perDay" : unit === "week" ? "perWeek" : "perMonth");
  $("trendFrom").textContent = keys[0];
  $("trendTo").textContent = keys[keys.length - 1];
};

let last = null; // last drawn data, kept so a language change can redraw without refetching
const draw = (rows, from, to, currency) => {
  last = [rows, from, to, currency];
  const { nets, list, slices, absSum, net } = reportTotals(rows);
  $("reportEmpty").hidden = list.length > 0;
  $("reportBody").hidden = list.length === 0;
  // Keep the selection across redraws (edit, delete, language) while that type is still in the range.
  if (!list.some(([slug]) => slug === selected)) selected = null;
  if (!list.length) { view = null; return; }
  view = { nets, absSum, net, currency, rows };
  drawDonut(slices, absSum);
  drawList(slices, absSum, currency);
  drawTrend(rows, from, to, currency);
  paintSelection();
};

// Controls --------------------------------------------------------------
let token = 0;
const update = async () => {
  const mine = ++token;
  $("reportError").textContent = "";
  const from = $("rFrom").value;
  const to = $("rTo").value;
  const currency = $("rCurrency").value;
  let rows;
  try {
    rows = await fetchRange(from, to, currency);
  } catch (e) {
    if (mine === token) $("reportError").textContent = e.message;
    return;
  }
  if (mine !== token) return; // a newer change replaced this one
  draw(rows, from, to, currency);
};

const limits = () => { $("rFrom").max = $("rTo").value; $("rTo").min = $("rFrom").value; };
const onRange = (changed) => {
  const f = $("rFrom");
  const t = $("rTo");
  if (!f.value || !t.value) return; // a cleared field: wait for a full date
  if (f.value > t.value) { if (changed === f) t.value = f.value; else f.value = t.value; }
  limits();
  update();
};
$("rFrom").addEventListener("change", () => onRange($("rFrom")));
$("rTo").addEventListener("change", () => onRange($("rTo")));
$("rCurrency").addEventListener("change", update);

// Records changed (add / edit / delete): refresh in the background so Reports is already current when opened.
document.addEventListener("expenses:changed", update);
const redraw = () => { if (last) draw(...last); };
document.addEventListener("expenses:view", redraw); // the donut gap is measured in pixels, so redraw once visible

limits();
update();
