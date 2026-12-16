// Builds a page element: el("button", { type: "button", textContent: "Save" }, ...children).
// props are set as element properties. Text given this way is never read as HTML.
export const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
