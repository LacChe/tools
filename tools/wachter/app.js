// Wachter page: draws the items and their links from the database as a diagram, and shows an item's entry in a
// panel. Entry bodies are HTML and only go on screen through sanitize.js.
import { sb, requireAuth } from "../../auth.js";
import { openData } from "../../shared/data.js?v=6";
import { check } from "../../shared/db.js";
import { t, getLang, applyStatic } from "./i18n.js";
import { safeFragment } from "./sanitize.js?v=2";

const NS = "http://www.w3.org/2000/svg";
// The books, in legend order. The nth book is drawn in --book-<n> (theme.css, which has spare slots).
// A new book needs a line here, its two strings in i18n.js and the database check on wachter_items.book.
const BOOKS = {
  wf: { name: "bookWf", legend: "legendWF" },
  sw: { name: "bookSw", legend: "legendSW" },
};
const bookColor = (id) => {
  const n = Object.keys(BOOKS).indexOf(id) + 1;
  return n ? `var(--book-${n}, var(--muted))` : "var(--muted)";
};

// Layout: a node's centre is at (X0 + col * COL_W, Y0 + row * ROW_H). The canvas is at least the size of the
// original layout and grows if the data reaches further, so a new column or row is never cut off.
const X0 = 110, Y0 = 114, COL_W = 235, ROW_H = 108, NODE_W = 150;
const MIN_W = 2030, MIN_H = 1740;
const px = (r) => ({ x: X0 + r.col * COL_W, y: Y0 + Number(r.row) * ROW_H });

let activeEl = null;
let selectedEdge = null;
const byId = new Map();
const $ = (id) => document.getElementById(id);
const field = (r, name) => r[`${name}_${getLang()}`];

// Legend entries for the books go before the line styles.
document.querySelector(".legend").prepend(...Object.entries(BOOKS).map(([id, book]) => {
  const item = document.createElement("div");
  const dot = document.createElement("span");
  dot.className = "dot";
  dot.style.background = bookColor(id);
  const name = document.createElement("span");
  name.dataset.i18n = book.legend;
  item.append(dot, name);
  return item;
}));

applyStatic(); // so "Loading…" and the title are already in the saved language
const { cache, hasAccess } = openData(await requireAuth());
const status = $("status");

const canvas = $("canvas");
const svg = $("edges");

// Draws the diagram, replacing any earlier drawing: the device copy first, then the server's answer if it differs.
function draw({ items, links: all }) {
  byId.clear();
  items.forEach((r) => byId.set(r.id, r));
  svg.replaceChildren();
  canvas.querySelectorAll(".node-box").forEach((n) => n.remove());
  activeEl = null;
  selectedEdge = null;

  // Links that point at an item that is not there are skipped instead of breaking the whole diagram.
  const links = all.filter((l) => {
    const ok = byId.has(l.from_id) && byId.has(l.to_id);
    if (!ok) console.warn(`wachter: link ${l.from_id} -> ${l.to_id} points at a missing item; skipped`);
    return ok;
  });

  // Canvas size from the data (never smaller than the original layout).
  const points = items.map(px);
  const width = Math.max(MIN_W, Math.max(...points.map((p) => p.x)) + NODE_W / 2 + (X0 - NODE_W / 2));
  const height = Math.max(MIN_H, Math.max(...points.map((p) => p.y)) + Y0);
  canvas.style.width = width + "px";
  canvas.style.height = height + "px";
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

  // Edges
  for (const l of links) {
    const a = byId.get(l.from_id), b = byId.get(l.to_id);
    const pa = px(a), pb = px(b);
    let d;
    if (l.back_ref) {
      const x1 = pa.x + 0, y1 = pa.y + 22, x2 = pb.x, y2 = pb.y + 22;
      d = `M ${x1} ${y1} C ${x1} ${y1 + 100}, ${x2} ${y1 + 100}, ${x2} ${y2}`;
    } else {
      const x1 = pa.x + 75, x2 = pb.x - 75, mx = (x1 + x2) / 2;
      d = `M ${x1} ${pa.y} C ${mx} ${pa.y}, ${mx} ${pb.y}, ${x2} ${pb.y}`;
    }
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "edge-group");
    g.dataset.id = `e-${l.from_id}-${l.to_id}`;
    const hit = document.createElementNS(NS, "path");
    hit.setAttribute("class", "edge-hit");
    hit.setAttribute("d", d);
    const line = document.createElementNS(NS, "path");
    line.setAttribute("class", "edge-line");
    line.setAttribute("d", d);
    line.style.stroke = bookColor(a.book);
    const optional = l.kind === "optional";
    if (optional) line.classList.add("optional");
    g.append(hit, line);
    svg.append(g);
  }

  // Nodes
  for (const r of items) {
    const p = px(r);
    const el = document.createElement("div");
    el.className = "node-box";
    el.dataset.node = r.id;
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    el.style.left = p.x + "px";
    el.style.top = p.y + "px";
    el.style.setProperty("--node-accent", bookColor(r.book));
    const num = document.createElement("span");
    num.className = "node-num";
    num.textContent = r.id;
    const label = document.createElement("span");
    label.className = "node-label";
    el.append(num, label);
    canvas.append(el);
  }

  document.querySelectorAll(".node-box").forEach((n) => {
    n.addEventListener("click", (e) => { e.stopPropagation(); openNode(n.dataset.node); });
    n.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openNode(n.dataset.node); }
    });
  });
  document.querySelectorAll(".edge-group").forEach((g) => {
    g.addEventListener("click", (e) => {
      e.stopPropagation();
      if (selectedEdge === g) { clearEdgeSelection(); return; }
      document.querySelectorAll(".edge-group").forEach((o) => {
        o.classList.toggle("selected", o === g);
        o.classList.toggle("dimmed", o !== g);
      });
      selectedEdge = g;
    });
  });
  renderLanguage();
  status.hidden = true;
  $("app").hidden = false;
}

const overlay = $("overlay");
const panelBook = $("panelBook");
const panelTitle = $("panelTitle");
const panelBody = $("panelBody");

function renderPanel(id) {
  const r = byId.get(Number(id));
  panelBook.textContent = BOOKS[r.book] ? t(BOOKS[r.book].name) : r.book;
  panelTitle.textContent = field(r, "title");
  // The body is HTML from the database; only known-safe tags and attributes get through (see sanitize.js).
  // Anything unusable is stripped out by the sanitizer; if it fails outright, show a message instead of the body.
  try {
    panelBody.replaceChildren(safeFragment(field(r, "body")));
  } catch (err) {
    console.error("entry body failed", err);
    const p = document.createElement("p");
    p.className = "error";
    p.textContent = t("bodyFail");
    panelBody.replaceChildren(p);
  }
}

// Everything that depends on the language and is not a plain [data-i18n] element.
function renderLanguage() {
  document.querySelectorAll(".node-box").forEach((el) => {
    const r = byId.get(Number(el.dataset.node));
    el.querySelector(".node-label").textContent = field(r, "label");
    el.setAttribute("aria-label", field(r, "title"));
  });
  if (activeEl) renderPanel(activeEl.dataset.node);
}

function openNode(id) {
  renderPanel(id);
  overlay.classList.add("open");
  activeEl?.classList.remove("active");
  activeEl = document.querySelector(`.node-box[data-node="${id}"]`);
  activeEl?.classList.add("active");
}
const closePanel = () => overlay.classList.remove("open");

$("panelClose").addEventListener("click", closePanel);
overlay.addEventListener("click", (e) => { if (e.target === overlay) closePanel(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePanel(); });

function clearEdgeSelection() {
  document.querySelectorAll(".edge-group").forEach((g) => g.classList.remove("selected", "dimmed"));
  selectedEdge = null;
}
$("frame").addEventListener("click", clearEdgeSelection);

// An empty answer is a failure, so it never replaces the saved copy.
async function load() {
  const [items, links] = await Promise.all([
    sb.from("wachter_items").select("*").order("id"),
    sb.from("wachter_links").select("*"),
  ]);
  const data = { items: check(items), links: check(links) };
  if (!data.items.length) throw new Error("no rows");
  return data;
}

try {
  if (!await hasAccess("wachter")) status.textContent = t("noAccess");
  else await cache.cached("wachter.data", load, draw);
} catch (e) {
  status.textContent = t("loadFail", { msg: e.message });
}
