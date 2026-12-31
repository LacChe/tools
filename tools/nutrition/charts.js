// SVG charts. No data logic and no imports: callers pass finished numbers and label text.
// x is a day's index among `count` days; a null value draws nothing, so lines have gaps.
const NS = "http://www.w3.org/2000/svg";
const W = 350; // about a phone's content width, so the SVG's text draws near its real size
const LEFT = 30;
const RIGHT = 6;
const PAD = 8; // room above and below so dots and labels are not cut off

const svg = (tag, attrs = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
  return n;
};

// The drawing area: scales, plus a grid line and value label for each of `ticks`.
const frame = (height, count, lo, hi, ticks) => {
  const root = svg("svg", { viewBox: `0 0 ${W} ${height}`, class: "chart-svg", role: "img" });
  const x = (i) => (count > 1 ? LEFT + (i / (count - 1)) * (W - LEFT - RIGHT) : (LEFT + W - RIGHT) / 2);
  const y = (v) => (hi === lo ? height / 2 : height - PAD - ((v - lo) / (hi - lo)) * (height - 2 * PAD));
  for (const v of ticks) {
    const text = svg("text", { x: 0, y: y(v) + 4, class: "tick" });
    text.textContent = v;
    root.append(svg("line", { x1: LEFT, x2: W - RIGHT, y1: y(v), y2: y(v), class: "grid" }), text);
  }
  return { root, x, y };
};

const dot = (cx, cy, r, color) => {
  const c = svg("circle", { cx, cy });
  if (typeof r === "number") c.setAttribute("r", r);
  else c.style.r = r;
  c.style.fill = color;
  return c;
};

// A very thin four-point star. Hidden unless the theme shows it.
const star = (cx, cy, color) => {
  const s = svg("path", { d: `M${cx - 3} ${cy}h6M${cx} ${cy - 6}v12`, class: "star-mark" });
  s.style.stroke = color;
  return s;
};

// points: [[x, y] | null]. Each unbroken run is a line; a run of one is a dot.
const drawLine = (root, points, color, width, stars = true) => {
  if (stars) for (const p of points) if (p) root.append(star(...p, color));
  let run = [];
  for (const p of [...points, null]) {
    if (p) { run.push(p); continue; }
    if (run.length === 1) root.append(dot(...run[0], `calc(var(${width}) * 1px + 0.5px)`, color));
    if (run.length > 1) {
      const line = svg("polyline", { points: run.join(" "), fill: "none", "stroke-linejoin": "round", "stroke-linecap": "round" });
      line.style.stroke = color;
      line.style.strokeWidth = `var(${width})`;
      root.append(line);
    }
    run = [];
  }
};

const labelRow = (texts) => {
  const row = document.createElement("div");
  row.className = "chart-labels";
  for (const text of texts) { const s = document.createElement("span"); s.textContent = text; row.append(s); }
  return row;
};

// series: [{ values: (ratio | null)[], color, width }] (width: name of a CSS variable), 1 = 100% of goal. Values above `max` are clipped to it.
export const percentChart = (node, { count, series, labels, max = 1.5 }) => {
  const { root, x, y } = frame(200, count, 0, max * 100, [0, 50, 100, 150]);
  root.append(svg("line", { x1: LEFT, x2: W - RIGHT, y1: y(100), y2: y(100), class: "guide" }));
  for (const s of series) {
    drawLine(root, s.values.map((v, i) => (v === null ? null : [x(i), y(Math.min(v, max) * 100)])), s.color, s.width);
  }
  node.replaceChildren(root, labelRow(labels));
};

// points: [{ x, value, trend }] ascending: a dot per value and a line through the trends.
export const weightChart = (node, { count, points, labels }) => {
  if (!points.length) { node.replaceChildren(); return; }
  const all = points.flatMap((p) => [p.value, p.trend]);
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const { root, x, y } = frame(100, count, lo, hi, [...new Set([lo, hi])]);
  for (const p of points) root.append(dot(x(p.x), y(p.value), 2.5, "var(--muted)"), star(x(p.x), y(p.value), "var(--muted)"));
  const line = points.map((p) => [x(p.x), y(p.trend)]);
  if (line.length > 1) drawLine(root, line, "var(--text)", "--nutrition-weight-line-width", false); // one point already has its dot
  node.replaceChildren(root, labelRow(labels));
};
