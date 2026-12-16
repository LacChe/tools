// One month, Monday first. Draws what it is given; choosing a day or a month is the caller's job.
import { t, getLang } from "./i18n.js?v=10";
import { el } from "../../shared/dom.js";
import { dayState, pickable, nextMonthDisabled, leadingBlanks } from "./rules.js?v=1";
import { localISO, parseISO } from "../../shared/dates.js";

// month: "YYYY-MM"; today: "YYYY-MM-DD". Days after today cannot be picked.
export function drawCalendar(root, { month, entriesByDate, incomplete, today, onPick, onMonth }) {
  const locale = getLang() === "zh" ? "zh-CN" : "en-GB";
  const first = parseISO(`${month}-01`);
  const year = first.getFullYear(), m = first.getMonth();

  const arrow = (text, step, label) => {
    const b = el("button", { type: "button", className: "nav-btn", textContent: text, ariaLabel: label });
    b.addEventListener("click", () => onMonth(localISO(new Date(year, m + step, 1)).slice(0, 7)));
    return b;
  };
  const next = arrow("›", 1, t("nextMonth"));
  next.disabled = nextMonthDisabled(month, today);
  const head = el("div", { className: "cal-head" }, arrow("‹", -1, t("prevMonth")),
    el("strong", { textContent: first.toLocaleDateString(locale, { month: "long", year: "numeric" }) }), next);

  // 2024-01-01 was a Monday.
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    el("span", { className: "cal-weekday", textContent: new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: "narrow" }) }));
  const blanks = Array.from({ length: leadingBlanks(month) }, () => el("span"));
  const days = Array.from({ length: new Date(year, m + 1, 0).getDate() }, (_, i) => {
    const date = `${month}-${String(i + 1).padStart(2, "0")}`;
    const state = dayState(date, entriesByDate, incomplete);
    const cell = el("button", { type: "button", className: `cal-day cal-${state}`, textContent: i + 1,
      ariaLabel: `${date} ${t(`cal_${state}`)}`, disabled: !pickable(date, today) });
    cell.addEventListener("click", () => onPick(date));
    return cell;
  });

  root.replaceChildren(head, el("div", { className: "cal-grid" }, ...weekdays, ...blanks, ...days),
    el("p", { className: "empty", textContent: t("calNote") }));
}
