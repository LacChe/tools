// The changes the server refused: a small button at the bottom of the page while there are any, opening a list where
// each can be tried again or thrown away. Text from the data goes in with textContent.
import { createI18n } from "./i18n.js";

const { t } = createI18n({ strings: {
  en: { close: "Close", count: "{n} not saved", title: "Not saved", retry: "Try again", discard: "Discard" },
  zh: { close: "关闭", count: "{n} 项未保存", title: "未保存", retry: "重试", discard: "丢弃" },
} });
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

export function showFailed(outbox) {
  const open = el("button", { type: "button", className: "unsaved", hidden: true });
  const list = el("ul", { className: "unsaved-list" });
  const close = el("button", { type: "button", className: "panel-close", textContent: "×", ariaLabel: t("close") });
  close.dataset.close = "";
  const overlay = el("div", { className: "overlay unsaved-overlay" }, el("div", { className: "panel", role: "dialog" },
    el("div", { className: "panel-header" }, el("h2", { className: "panel-title", textContent: t("title") }), close), list));
  const hide = () => overlay.classList.remove("open");
  close.addEventListener("click", hide);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) hide(); });
  open.addEventListener("click", () => overlay.classList.add("open"));

  function draw() {
    const failed = outbox.failed();
    open.hidden = !failed.length;
    open.textContent = t("count", { n: failed.length });
    if (!failed.length) hide();
    list.replaceChildren(...failed.map((change) => {
      const retry = el("button", { type: "button", textContent: t("retry") });
      retry.addEventListener("click", () => { outbox.retry(change.id); outbox.flush(); });
      const discard = el("button", { type: "button", textContent: t("discard") });
      discard.addEventListener("click", () => outbox.discard(change.id));
      return el("li", {}, el("p", { textContent: change.label ?? change.app }), el("p", { className: "error", textContent: change.error }), retry, discard);
    }));
  }
  document.body.append(open, overlay);
  document.addEventListener("outbox:change", draw);
  draw();
}
