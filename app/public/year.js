// The year, the look back, and the page about who he is becoming. Only real days are drawn.
import { bar, $, el, button, back, draft, remember, icon, sheet, toast, editor } from "./ui.js";
import { S, m, app, go, put, newId } from "./state.js";
import { NAME, MAX } from "./lib/model.js";
import { addDays, format, makeDay, monthLength, sundayFor } from "./lib/day.js";
import { mini, prepare, statue } from "./figure.js";
import { heading, weekRow } from "./screens.js";

const Y = { k: "all", pick: null };
export const resetYear = () => { Y.pick = S.day; };
const ROW = 39, LEFT = 34, TALL = 29; // one line a month, so the whole year fits the screen
const within = (d) => (d > S.day ? S.day : d < m.first(S.day) ? m.first(S.day) : d);
const spot = (month, n, width) => { const s = (width - LEFT) / 31; return { x: LEFT + s * (n - 0.5), y: month * ROW - 6, s }; };

function insight() {
  const y = +Y.pick.slice(0, 4), month = +Y.pick.slice(5, 7), name = format(Y.pick, { month: "long" });
  let n = 0; for (let i = 1; i <= monthLength(y, month); i++) if (m.mark(makeDay(y, month, i), S.day, Y.k)?.hit) n++;
  if (n) return `${Y.k === "all" ? "Up" : NAME[Y.k]} on ${n} ${n === 1 ? "day" : "days"} in ${name}`;
  return m.first(S.day) === S.day ? "Your year starts here" : `${name}, nothing marked yet`;
}
function draw() {
  const c = $("#frieze"), g = prepare(c), w = c.clientWidth, y = +Y.pick.slice(0, 4);
  g.font = '400 13px -apple-system,system-ui,"Segoe UI",sans-serif';
  for (let month = 1; month <= 12; month++) {
    const days = monthLength(y, month);
    g.fillStyle = "#b4b4b4"; g.fillText(format(makeDay(y, month, 1), { month: "short" }).slice(0, 3), 0, month * ROW - 6);
    // good days stand back in grey, misses are white; days in a row on the ground share one lying figure on one white line
    for (let n = 1, len; n <= days; n += len) {
      len = 1; const d = makeDay(y, month, n), k = m.mark(d, S.day, Y.k); if (!k) continue;
      const p = k.pose, flat = p === 0 || p === 6, q = spot(month, n, w);
      if (flat && !k.open) while (n + len <= days) { const o = m.mark(makeDay(y, month, n + len), S.day, Y.k); if (!o || o.open || o.pose !== p) break; len++; }
      const returned = m.gapBefore(d, S.day, Y.k) > 1; // the day he came back is as bright as the gap
      g.globalAlpha = k.open || returned || p < 4 ? 1 : p === 4 ? 0.8 : 0.42;
      mini(g, p === 2 || p === 3 ? 1 : p, q.x + ((len - 1) * q.s) / 2, q.y, flat ? Math.min(TALL, Math.max(k.open ? 20 : 15, len * q.s * 1.12)) : p < 4 ? TALL * 0.8 : TALL, k.open);
      g.globalAlpha = 1; g.fillStyle = "#fff";
      if (p === 0 && len > 1) g.fillRect(q.x - q.s / 2, q.y + 2, q.s * len, 1);
    }
  }
  const q = spot(+Y.pick.slice(5, 7), +Y.pick.slice(8), w); g.fillStyle = "#fff"; g.fillRect(q.x - q.s / 2, q.y + 2, q.s, 4);
  $(".about span").textContent = m.about(Y.pick, S.day, Y.k); $("#ins").textContent = insight();
}
function pick(d) { const y = Y.pick.slice(0, 4); Y.pick = within(d); if (Y.pick.slice(0, 4) === y) draw(); else app.render(false); }
function touch(e) {
  const s = (e.currentTarget.clientWidth - LEFT) / 31, month = Math.min(12, Math.max(1, Math.ceil(e.offsetY / ROW))), y = +Y.pick.slice(0, 4);
  const d = within(makeDay(y, month, Math.min(monthLength(y, month), Math.max(1, Math.ceil((e.offsetX - LEFT) / s)))));
  if (d !== Y.pick) pick(d);
}
function dayDetails() {
  const x = m.day(Y.pick), p = m.get(`pick:${Y.pick}`) || {}, min = m.minutes(Y.pick, Date.now());
  const said = { focus: [m.get(`focus:${Y.pick}`)?.task, min ? `${min} min` : ""].filter(Boolean).join(", "), body: p.body, mind: p.mind, todo: m.doneTodos(Y.pick).map((t) => t.text).join("\n") };
  const line = (name, text) => text && el("p", {}, el("b", {}, name), "\n" + text);
  sheet(format(Y.pick, { weekday: "long", day: "numeric", month: "long" }), el("p", {}, m.about(Y.pick, S.day).split(" Made:")[0].replace(/^[^.]*\. /, "")),
    x.done.map((k) => line(NAME[k], said[k])), line("Made", x.made), line("Felt", x.felt), line("First for the next day", x.line));
}
export function year() {
  Y.pick = within(Y.pick || S.day);
  const y = +Y.pick.slice(0, 4), from = +m.first(S.day).slice(0, 4), to = +S.day.slice(0, 4);
  return { after: draw, node: el("div", { class: "view" }, el("div", { class: "upper page" },
    el("div", { class: "bar" }, back("Today", () => go("home")), el("span", {}, [y - 1, y + 1].filter((o) => o >= from && o <= to).map((o) => button("plain", String(o), () => { Y.pick = o < y ? `${o}-12-31` : `${o}-01-01`; app.render(false); })))),
    el("div", { class: "seg", role: "group", "aria-label": "Show" }, ["all", "body", "mind", "todo", "focus"].map((k) => button("", k === "all" ? "All" : NAME[k], () => { Y.k = k; app.render(false); }, { "aria-pressed": String(Y.k === k) }))),
    el("h1", { id: "ins", tabindex: "-1" }),
    el("div", { class: "day" }, button("about", el("span"), dayDetails, { "data-key": "about" }), button("round", icon("back"), () => pick(addDays(Y.pick, -1)), { "aria-label": "Previous day", "data-key": "prev" }), button("round", icon("next"), () => pick(addDays(Y.pick, 1)), { "aria-label": "Next day", "data-key": "next" })),
    el("canvas", { id: "frieze", role: "img", "aria-label": `Every day of ${y} so far as a small figure. Standing means done, lying down means not done, leaning on one elbow means rest, an outline means today is not over. Use the previous and next buttons to read each day.`, onclick: touch, onpointermove: (e) => { if (e.buttons || e.pointerType === "touch") touch(e); } }),
    el("div", { class: "pair" }, button("plain", "Look back", () => go("week")), button("plain", "Who I'm becoming", () => go("me"))))) };
}

// ---------- the Sunday look back ----------
export function week() {
  const first = m.first(S.day), sunday = sundayFor(S.day, first), days = Array.from({ length: 7 }, (_, i) => addDays(sunday, i - 6)).filter((d) => d <= S.day && d >= first);
  const made = days.filter((d) => m.day(d).made), focus = days.filter((d) => m.day(d).done.includes("focus")).length, came = days.filter((d) => m.gapBefore(d, S.day) > 0), ideas = m.unsorted().length;
  const f = el("textarea", { rows: 2, maxlength: MAX.made, "aria-label": "Keep, shrink or drop something?", value: m.get(`week:${sunday}`)?.text }), note = `week.${sunday}`, figures = weekRow(sunday, days);
  remember(f, note);
  return { after: figures.draw, node: el("div", { class: "view" }, el("div", { class: "upper page" }, bar("Year", () => go("year")), heading("Your week"), figures,
    el("h2", {}, "What you made"), made.length ? made.map((d) => el("p", { class: "lead" }, `${format(d, { weekday: "long" })}: ${m.day(d).made}`)) : el("p", {}, "Nothing written down."),
    el("h2", {}, "Focus"), el("p", { class: "lead" }, focus ? `${focus} ${focus === 1 ? "day" : "days"}` : "Not this time"),
    came.length > 0 && [el("h2", {}, "You came back"), el("p", { class: "lead" }, came.map((d) => format(d, { weekday: "long" })).join(", "))],
    el("h2", {}, "Keep, shrink or drop something?"), f, button("go", "Save", () => { if (put([`week:${sunday}`, { text: f.value.trim() }])) { draft.set(note, ""); go("year"); toast("Saved."); } }),
    ideas > 0 && button("alt", `Sort ${ideas} ${ideas === 1 ? "idea" : "ideas"}, if you like`, () => go("sort")))) };
}
// An idea becomes a to-do only after he has said what he would do.
export function ideaToTodo({ key, ...idea }) {
  editor({ title: "What would you actually do first?", value: idea.text, max: MAX.thought, long: true, actions: [{ name: "Save to-do", do: (text) => {
    if (!put([newId("todo"), { text, made: S.day, day: null, done: null }], [key, { ...idea, sorted: true, gone: true }])) return false;
    app.render(); toast("It's in your to-dos, under later.");
  } }] });
}
function ideaToProject({ key, ...idea }) {
  editor({ title: "Name the project", value: idea.text.slice(0, MAX.project), max: MAX.project, actions: [{ name: "Add project", do: (name) => {
    // the idea itself stays unless the name says all of it
    if (!put([newId("project"), { name, now: false }], [key, { ...idea, sorted: true, gone: name === idea.text }])) return false;
    app.render(); toast("Added to your projects.");
  } }] });
}
export function sort() {
  const [idea, ...rest] = m.unsorted();
  if (!idea) return { node: el("div", { class: "view" }, el("div", { class: "upper page" }, bar("Look back", () => go("week")), heading("All sorted"), button("alt", "Done", () => go("home")))) };
  const { key, ...v } = idea, set = (x) => { if (put([key, { ...v, ...x }])) { app.render(); toast(x.gone ? "Removed." : "Kept as an idea.", () => { if (put([key, v])) app.render(); }); } };
  return { node: el("div", { class: "view" }, el("div", { class: "upper page" }, bar("Stop for now", () => go("week")), heading(idea.text), el("p", {}, `Written ${format(idea.made)}. ${rest.length ? rest.length + " more after this." : "The last one."}`)),
    el("div", { class: "act buttons" }, button("alt", "To-do", () => ideaToTodo(idea)), button("alt", "Project", () => ideaToProject(idea)), button("alt", "Keep", () => set({ sorted: true })), button("alt", "Remove", () => set({ sorted: true, gone: true })))) };
}

// ---------- who I'm becoming ----------
export function me() {
  const v = m.get("me") || {}, parts = ["who", "big", "why"], field = (k, label) => el("label", { class: "field" }, el("span", {}, label), remember(el("textarea", { rows: 3, maxlength: MAX.me, name: k, value: v[k] }), "me." + k));
  const f = el("form", { onsubmit: (e) => { e.preventDefault(); if (put(["me", Object.fromEntries(parts.map((k) => [k, f.elements[k].value.trim()]))])) { parts.forEach((k) => draft.set("me." + k, "")); go("year"); toast("Saved."); } } },
    field("who", "Who that person is"), field("big", "The one big thing for 2027"), field("why", "Why"), el("button", { class: "go" }, "Save"));
  return { node: el("div", { class: "view" }, el("div", { class: "upper page" }, bar("Year", () => go("year")), el("div", { class: "beside" }, heading("Who I'm becoming"), statue(70, 0.2)), f)) };
}
