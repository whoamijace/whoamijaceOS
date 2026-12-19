// Small pieces every screen uses. Anything the person types goes in as a text node or a field value, never as markup.
export const $ = (q, from = document) => from.querySelector(q);
export const calm = matchMedia("(prefers-reduced-motion:reduce)");

const ICONS = { // one set, 24 grid, 1.6 stroke
  body: '<circle cx="7.5" cy="5.5" r="2.5"/><path d="M6 11c-1.5 3-1.5 5.5 0 8h3l5-6.5 5.5 6.5M7.5 11l4.5 3.5"/>',
  mind: '<path d="M8.5 20.5v-3.2C5.8 16 4.5 13.7 4.5 11a7.5 7.5 0 0 1 15 0c0 2.7-1.3 5-4 6.3v3.2"/><path d="M8.5 11.5c1 1.3 2.6 1.3 3.5 0 .9 1.3 2.5 1.3 3.5 0"/>',
  todo: '<path d="M3.5 6.5l1.7 1.7L8 5M3.5 16.5l1.7 1.7L8 15M12 6.7h8.5M12 16.7h8.5"/>',
  focus: '<path d="M4 8.5V4h4.5M15.5 4H20v4.5M20 15.5V20h-4.5M8.5 20H4v-4.5"/><circle cx="12" cy="12" r="2.6"/>',
  year: '<path d="M5 20V6M10 20V6M19.5 20V6M13 20h3.5"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', tick: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<circle cx="12" cy="12" r="9.5"/><path class="mark" d="M7.5 12.3l3 3 6-6.3"/>',
};
export function icon(name, cls = "") {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("class", "i " + cls); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
  s.innerHTML = ICONS[name]; // only the fixed drawings above
  return s;
}
export function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "value") n.value = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : v);
  }
  n.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
  return n;
}
export const button = (cls, text, onclick, more = {}) => el("button", { type: "button", class: cls, onclick, "data-key": typeof text === "string" ? text : null, ...more }, text);
export const back = (text, onclick) => button("back", [icon("back"), text], onclick, { "data-key": "back" });
// The way back on a page that scrolls: it stays at the top.
export const bar = (...a) => el("div", { class: "bar" }, back(...a));
export const tick = (text, on, onclick, more = {}) => el("button", { type: "button", class: "tick", role: "checkbox", "aria-checked": String(!!on), onclick, "data-key": "tick " + text, ...more }, icon("check"), el("span", {}, text));
export const row = (text, note, onclick) => el("button", { type: "button", class: "row", onclick, "data-key": "row " + text }, el("span", {}, text, note && el("small", { class: "s" }, note)), icon("next"));

// ---- telling the person what happened ----
export const say = (t) => { $("#say").textContent = t; };
let timer = 0;
const hide = () => { clearTimeout(timer); const t = $("#toast"); if (t.matches(":popover-open")) t.hidePopover(); };
export function toast(text, undo) {
  const t = $("#toast"); hide(); t.replaceChildren(el("span", {}, text), ...(undo ? [button("", "Undo", () => { hide(); undo(); })] : []));
  t.showPopover(); say(text); timer = setTimeout(hide, undo ? 6000 : Math.max(3500, text.length * 70));
}

// ---- unfinished typing survives the phone closing the app ----
const DRAFT = "getup.draft.";
export const draft = {
  get: (k) => { try { return localStorage.getItem(DRAFT + k); } catch { return null; } },
  set: (k, v) => { try { if (v) localStorage.setItem(DRAFT + k, v); else localStorage.removeItem(DRAFT + k); } catch {} }, // full storage is reported when he saves
  keys: () => Object.keys(localStorage).filter((k) => k.startsWith(DRAFT)).map((k) => k.slice(DRAFT.length)),
};
// A field that picks up its unfinished text again.
export function remember(f, key) { f.value = draft.get(key) ?? f.value; f.addEventListener("input", () => draft.set(key, f.value)); return f; }

// ---- sheets ----
const dlg = $("#sheet");
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
export const closeSheet = () => { if (dlg.open) dlg.close(); };
export const sheetOpen = () => dlg.open;
export function sheet(title, ...kids) {
  hide();
  dlg.replaceChildren(el("div", { class: "head" }, el("h2", { id: "sheet-title" }, title), button("round", icon("close"), closeSheet, { "aria-label": "Close" })), ...kids.flat().filter(Boolean));
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  ($("textarea,input:not([type=time])", dlg) || $("[aria-checked=true],.round", dlg)).focus(); // in the same tap, or the iPhone keeps its keyboard shut
}
// One main field and its buttons. `do` gets the text and returns false when it could not be saved.
export function editor({ title, label = title, value = "", max, long, placeholder, actions, keep, second }) {
  const err = el("p", { class: "err", role: "alert" });
  const f = el(long ? "textarea" : "input", { "aria-label": label, maxlength: max, placeholder, autocomplete: "off", rows: long ? 4 : null, enterkeyhint: long ? null : "done", value });
  if (keep) remember(f, keep);
  const run = (a) => {
    const t = f.value.trim();
    if (!t && !a.empty) { err.textContent = "Write something first."; return f.focus(); }
    closeSheet(); // first, so an action can open the next sheet
    if (a.do(t) !== false) { if (keep) draft.set(keep, ""); return; }
    hide(); err.textContent = $("#toast span")?.textContent || "That was not saved."; // a message behind the sheet would be dimmed
    dlg.showModal(); f.focus();
  };
  sheet(title, el("form", { onsubmit: (e) => { e.preventDefault(); run(actions[0]); } }, f, second, err,
    el("div", { class: "buttons" }, actions.map((a, i) => el("button", { type: i ? "button" : "submit", class: i ? (a.quiet ? "plain" : "alt") : "go", onclick: i ? () => run(a) : null }, a.name)))));
}

// ---- the keyboard covers the bottom of the page on iPhone; move things by what is really visible ----
const vv = window.visualViewport;
function fitKeyboard() {
  const zoomed = vv.scale > 1.01, hidden = zoomed ? 0 : innerHeight - vv.height - vv.offsetTop; // zoomed in is not a keyboard
  document.documentElement.style.setProperty("--kb", (hidden > 80 ? hidden : 0) + "px");
  document.documentElement.style.setProperty("--vh", (zoomed ? innerHeight : vv.height) + "px");
}
if (vv) { vv.addEventListener("resize", fitKeyboard); vv.addEventListener("scroll", fitKeyboard); fitKeyboard(); }
