// The Day page's totals: calories against goal, then protein, fat and carbs side by side.
import { sumMacros, percentOfGoal } from "./macros.js?v=3";
import { el } from "./fields.js?v=3";
import { round } from "../../shared/numbers.js";

// A bar capped at 100%; the exact percent is in the text. Nothing when there is no ratio.
const bar = (ratio) => {
  if (ratio === null) return [];
  const fill = el("div", { className: "fill" });
  fill.style.width = `${Math.min(ratio, 1) * 100}%`;
  return [el("div", { className: "track" }, fill)];
};
const percent = (ratio) => (ratio === null ? "" : `${Math.round(ratio * 100)}%`);

export function drawSummary(root, { entries, goal }, t) {
  const totals = sumMacros(entries);
  const pct = percentOfGoal(totals, goal); // null with no goal; a key is null for a goal of 0
  const kcalRatio = pct?.kcal ?? null;
  const of = goal ? ` / ${Math.round(sumMacros([goal]).kcal)}` : "";

  const calories = el("div", { className: "m-kcal" },
    el("div", { className: "kcal-line" },
      el("span", {}, el("strong", { textContent: Math.round(totals.kcal) }), `${of} ${t("kcal")}`),
      el("span", { className: "kcal-pct", textContent: percent(kcalRatio) })),
    ...bar(kcalRatio));
  const macros = ["protein", "fat", "carbs"].map((k) => {
    const r = pct?.[k] ?? null;
    const text = `${t(k)} ${round(totals[k], 1)} ${t("unit_g")}${r === null ? "" : ` · ${percent(r)}`}`;
    return el("div", { className: `m-${k}` }, el("span", { textContent: text }), ...bar(r));
  });

  root.replaceChildren(calories, el("div", { className: "macro-row" }, ...macros),
    ...(goal ? [] : [el("p", { className: "empty", textContent: t("setGoalPrompt") })]));
}
