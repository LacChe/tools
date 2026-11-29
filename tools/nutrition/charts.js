// Small DOM and SVG helpers for a line and bars. No data logic and no imports: callers pass finished numbers.
// Both draw into `root` with replaceChildren and take their color from opts.color, a CSS variable such as "var(--macro-fat)".
const NS = "http://www.w3.org/2000/svg";
const W = 300;
const H = 100;

const svg = (tag, attrs = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
};
const frame = () => svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart-svg", role: "img" });

// Only the first and last label are shown, so a long series stays readable.
const labels = (first, last) => {
  const row = document.createElement("div");
  row.className = "chart-labels";
  for (const text of [first, last]) { const s = document.createElement("span"); s.textContent = text; row.append(s); }
  return row;
};

// bars: [{ label, value: ratio | null }]; null draws a gap; values above max are clipped at max.
// A thin dashed guide is drawn at `guide` (1 = 100% of goal).
export const barChart = (root, bars, { color, max = 1.5, guide } = {}) => {
  if (!bars.length) { root.replaceChildren(); return; }
  const s = frame();
  const slot = W / bars.length;
  const bw = Math.max(1, slot * 0.7);
  bars.forEach((b, i) => {
    if (b.value === null) return;
    const h = (Math.min(b.value, max) / max) * H;
    const r = svg("rect", { x: i * slot + (slot - bw) / 2, y: H - h, width: bw, height: h });
    r.style.fill = color;
    s.append(r);
  });
  if (guide != null) {
    const y = H - (Math.min(guide, max) / max) * H;
    s.append(svg("line", { x1: 0, x2: W, y1: y, y2: y, class: "guide" }));
  }
  root.replaceChildren(s, labels(bars[0].label, bars[bars.length - 1].label));
};

// points: [{ date, value }] ascending: one line, x placed by date, with only the first and last date labelled.
export const lineChart = (root, points, { color } = {}) => {
  if (!points.length) { root.replaceChildren(); return; }
  const pad = 8;
  const t0 = Date.parse(points[0].date);
  const span = Date.parse(points[points.length - 1].date) - t0 || 1;
  const values = points.map((p) => p.value);
  const lo = Math.min(...values);
  const range = Math.max(...values) - lo; // 0 for a flat line or a single point: draw it in the middle
  const xy = points.map((p) => [
    pad + ((Date.parse(p.date) - t0) / span) * (W - 2 * pad),
    range === 0 ? H / 2 : H - pad - ((p.value - lo) / range) * (H - 2 * pad),
  ]);
  const s = frame();
  if (xy.length > 1) {
    const line = svg("polyline", { points: xy.map(([x, y]) => `${x},${y}`).join(" "), fill: "none", "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" });
    line.style.stroke = color;
    s.append(line);
  }
  const [x, y] = xy[xy.length - 1];
  const dot = svg("circle", { cx: x, cy: y, r: 3 });
  dot.style.fill = color;
  s.append(dot);
  root.replaceChildren(s, labels(points[0].date, points[points.length - 1].date));
};
