// Draws the SOQL page from soql-data.js and soql-rules.js. All text goes in with textContent.
import { ok } from "./gate.js";
import { CONTEXTS, clauses, items, restrictions } from "./soql-data.js?v=1";
import { unavailable, toggle, reset } from "./soql-rules.js?v=1";

if (ok) {
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const byId = new Map(items.map((i) => [i.id, i]));
  const groupOf = new Map(clauses.flatMap((c) => c.groups).map((g) => [g.id, g]));
  const DAGGER = " †";

  let selected = new Set();
  let context = "any";
  let lastFocus = null;

  // The popup ------------------------------------------------------------------------------------
  function openPopup(id) {
    const item = byId.get(id);
    const info = item.shared ? groupOf.get(item.shared).info : item;
    const body = $("popupBody");
    body.replaceChildren();
    $("popupTitle").textContent = item.label + (info.verified ? "" : DAGGER);
    const reasons = unavailable(selected, context).get(id);
    if (reasons) {
      const box = el("div", "reason");
      box.append(el("strong", null, selected.has(id) ? "Conflict" : "Unavailable"));
      for (const r of reasons) box.append(el("p", null, r));
      body.append(box);
    }
    body.append(el("p", "edit-info", info.summary));
    if (info.example) body.append(el("pre", "example", info.example));
    const related = restrictions.filter((r) => r.itemIds.includes(id) && !reasons?.includes(r.text)); // the red box already shows its reasons
    if (related.length) {
      body.append(el("h3", "sec-title", "Restrictions"));
      const ul = el("ul", "plain");
      for (const r of related) ul.append(el("li", null, r.text + (r.verified ? "" : DAGGER)));
      body.append(ul);
    }
    if (info.url) {
      const a = el("a", "doc-link", "Salesforce docs");
      a.href = info.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      body.append(a);
    }
    lastFocus = document.activeElement;
    $("popup").classList.add("open");
    $("popupClose").focus();
  }
  function closePopup() {
    if (!$("popup").classList.contains("open")) return;
    $("popup").classList.remove("open");
    lastFocus?.focus();
  }
  $("popupClose").addEventListener("click", closePopup);
  $("popup").addEventListener("click", (e) => { if (e.target === $("popup")) closePopup(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePopup(); });

  // The query ------------------------------------------------------------------------------------
  const cells = new Map(); // item id -> { wrap, label }
  const render = () => {
    const blocked = unavailable(selected, context);
    for (const [id, { wrap, label }] of cells) {
      const on = selected.has(id);
      wrap.classList.toggle("selected", on);
      wrap.classList.toggle("dimmed", blocked.has(id) && !on);
      wrap.classList.toggle("conflict", blocked.has(id) && on);
      label.setAttribute("aria-pressed", String(on));
    }
    for (const b of document.querySelectorAll("#context button")) b.setAttribute("aria-pressed", String(b.dataset.id === context));
  };
  const press = (id) => {
    const r = toggle(selected, id, context);
    selected = r.selected;
    render();
    if (r.reasons) openPopup(id);
  };

  // A button that shows and hides its section.
  const foldable = (head, body, open) => {
    body.hidden = !open;
    head.setAttribute("aria-expanded", String(open));
    head.addEventListener("click", () => {
      body.hidden = !body.hidden;
      head.setAttribute("aria-expanded", String(!body.hidden));
    });
  };

  for (const clause of clauses) {
    const sec = el("section", `clause ${clause.required ? "required" : "optional"}`);
    const head = el("button", "clause-name", clause.name);
    head.type = "button";
    const body = el("div", "clause-body");
    for (const group of clause.groups) {
      const box = el("div", "group");
      const list = el("div", "items");
      for (const id of group.itemIds) {
        const item = byId.get(id);
        const wrap = el("span", "item");
        const label = el("button", "item-label", item.label + (item.shared || item.verified ? "" : DAGGER));
        label.type = "button";
        label.addEventListener("click", () => press(id)); // tap adds or removes
        const info = el("button", "item-info", "?");
        info.type = "button";
        info.setAttribute("aria-label", `About ${item.label}`);
        info.addEventListener("click", () => openPopup(id)); // ? opens the details
        wrap.append(label, info);
        list.append(wrap);
        cells.set(id, { wrap, label });
      }
      if (group.collapsed) {
        const gh = el("button", "group-name", `${group.title} (${group.itemIds.length})`);
        gh.type = "button";
        box.append(gh, list);
        foldable(gh, list, false);
      } else {
        if (clause.groups.length > 1) box.append(el("h3", "group-title", group.title));
        box.append(list);
      }
      body.append(box);
    }
    sec.append(head, body);
    foldable(head, body, true);
    $("query").append(sec);
  }

  // Context row and Reset ------------------------------------------------------------------------
  for (const c of CONTEXTS) {
    const b = el("button", null, c.label);
    b.type = "button";
    b.dataset.id = c.id;
    b.addEventListener("click", () => { context = c.id; render(); });
    $("context").append(b);
  }
  $("reset").addEventListener("click", () => {
    ({ selected, context } = reset());
    render();
  });

  // Restrictions, always listed in full ----------------------------------------------------------
  const groups = new Map();
  for (const r of restrictions) groups.set(r.group, [...(groups.get(r.group) ?? []), r]);
  for (const [name, list] of groups) {
    $("restrictions").append(el("h3", "group-title", name));
    const ul = el("ul", "plain");
    for (const r of list) ul.append(el("li", null, r.text + (r.verified ? "" : DAGGER)));
    $("restrictions").append(ul);
  }

  render();
}
