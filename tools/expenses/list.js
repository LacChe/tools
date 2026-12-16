// Draws the Records list: one section per day with its totals and bar, then that day's rows. Keeps no state.
import { fmt, money, catColor } from "./common.js";
import { t } from "./i18n.js";
import { groupByDay, daySums } from "./logic.js?v=2";

// lab(slug): a type's name. onPick(entry): a row was tapped.
export function drawList(list, { entries, catOrder, lab, onPick }) {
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
      b.addEventListener("click", () => onPick(e));
      section.append(b);
    }
    list.append(section);
  }
}
