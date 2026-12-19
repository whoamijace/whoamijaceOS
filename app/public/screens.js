// Today and the four areas.
import { bar, $, el, icon, button, back, tick, row, say, toast, sheet, closeSheet, editor } from "./ui.js";
import { S, m, db, app, go, put, newId } from "./state.js";
import { AREAS, NAME, LOW, MAX } from "./lib/model.js";
import { addDays, clock, format, focusClock, focusMinutes } from "./lib/day.js";
import * as figure from "./figure.js";

const POSE = ["lying down", "sitting up", "on one knee", "pushing up", "standing, head down", "standing tall", "resting on one elbow"];
export const heading = (text, cls = "") => el("h1", { tabindex: "-1", class: cls + (text.length > 60 ? " long" : "") }, text);
export const clockRow = () => el("div", { class: "clock" }, el("span", { class: "s", id: "clock" }, `${format(S.day, { weekday: "long" })} ${clock(new Date())}`),
  button("plain", "More", () => go("more"), { "aria-label": "More: ideas, projects, habits and settings", "data-key": "clock" }));
export const goalNow = () => { const x = m.day(S.day); return x.rest ? -14 : x.level * 14; };
export function habitTick(h) {
  const did = `did:${S.day}:${h.key.split(":")[1]}`;
  return tick(`After I ${h.after}, I ${h.do}`, m.get(did), () => { if (put([did, !m.get(did)])) app.render(false); }, { class: "tick habit" });
}

// ---------- today ----------
// The seven small figures up to `last`: a button to the year on the morning screen, a plain picture in the look back.
export function weekRow(last, real) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(last, i - 6)), marks = days.map((d) => m.mark(d, S.day)), canvas = el("canvas");
  const label = (d, k) => (k.rest ? "Rest" : d === S.day ? "Today" : m.day(d).done.length ? m.day(d).done.length + "/4" : "–");
  const spoken = days.filter((d, i) => marks[i]).map((d) => m.about(d, S.day).split(" Made:")[0]).join(" ");
  const inside = [canvas, el("span", { class: "s" }, days.map((d, i) => el("span", { class: d === S.day ? "now" : null }, marks[i] && [format(d, { weekday: "narrow" }), el("br"), label(d, marks[i])])))];
  const b = real ? el("div", { class: "wk", role: "img", "aria-label": spoken }, inside)
    : button("wk", [...inside, icon("next")], () => go("year"), { "aria-label": `Last seven days. ${spoken} Open the year`, "data-key": "week" });
  b.draw = () => { const g = figure.prepare(canvas), s = canvas.clientWidth / 7; marks.forEach((k, i) => k && figure.mini(g, k.pose, s * (i + 0.5), 55, k.pose === 0 || k.pose === 6 ? 46 : 52, k.open)); };
  return b;
}
export function home() {
  const x = m.day(S.day), next = AREAS.find((a) => !x.done.includes(a)), task = m.task(S.day), h = m.habit("morning"), lying = !x.started && !x.rest, min = m.minutes(S.day, Date.now());
  const note = { focus: `${task}, ${min < 10 ? 10 - min : min} min`, body: m.pick(S.day, "body"), mind: m.pick(S.day, "mind"), todo: m.todos(S.day).find((t) => !t.done)?.text || "One small thing" };
  const act = x.rest ? button("alt wide", "End rest day", () => { if (put([`rest:${S.day}`, false])) app.render(); })
    : lying ? [el("button", { type: "button", class: "go", "data-key": "start", onclick: () => { if (put([`start:${S.day}`, true])) { app.render(); say("Started. The figure sits up."); } } }, "Start", el("span", { class: "s" }, note.focus)),
      button("alt", "Rest", () => { if (put([`rest:${S.day}`, true])) { app.render(); say("Rest day. The figure leans on one elbow."); } })]
    : next && el("button", { type: "button", class: "go", "data-key": "open", onclick: () => go(next) }, `Open ${LOW[next]}`, el("span", { class: "s" }, note[next]));
  const tall = !x.rest && x.level >= 4 && !app.large, night = m.day(addDays(S.day, -1)).line, line = m.get(`focus:${S.day}`)?.task || night;
  return {
    change: lying, goal: goalNow(), big: x.level === 5 && !x.rest ? 1 : 0, line: lying ? line || "One small thing is enough." : null,
    node: el("div", { class: "view" },
      el("section", { class: `upper recap ${tall ? "narrow" : ""}`, "aria-label": "Recap" }, clockRow(), heading(m.headline(S.day)), !tall && weekRow(S.day), h && habitTick(h)),
      lying && button("linebtn", el("span", { class: "s" }, "Change"), changeTask, { "aria-label": `${night ? `Last night you wrote: ${night}. ` : ""}Today's first thing: ${task}. Change it`, "data-key": "line" }),
      act && el("div", { class: "act" }, act)),
  };
}
const focusNow = () => ({ min: null, ...m.get(`focus:${S.day}`), task: m.task(S.day) });
function changeTask() {
  editor({ title: "What comes first today?", value: m.task(S.day), max: MAX.line, actions: [{ name: "Save", do: (task) => put([`focus:${S.day}`, { ...focusNow(), task }]) && app.render(false) }] });
}

// ---------- focus timer ----------
export const timerRunning = () => !!m.get(`focus:${S.day}`)?.from;
export function tickTimer() {
  const b = $("#time"); if (!b) return;
  const f = m.get(`focus:${S.day}`), t = focusMinutes(f, Date.now()), text = focusClock(t);
  if (b.textContent !== text) b.textContent = text;
  const unit = $("#unit"), words = t >= 10 ? (f.from ? "minutes. That counts." : "minutes today") : f?.from ? "minutes left" : t ? "minutes to go" : "Ten minutes is enough";
  if (unit.textContent !== words) { if (unit.textContent && f?.from && t >= 10) say("Ten minutes. That counts."); unit.textContent = words; }
}
const stopped = (f) => ({ ...f, min: focusMinutes(f, Date.now()), from: null });
function timer() {
  const f = focusNow();
  if (put([`focus:${S.day}`, f.from ? stopped(f) : { ...f, from: Date.now() }])) app.render(false);
}
// A timer left running on an earlier day is closed there, never carried into today.
export function closeOldTimers() { for (const k of db.keys("focus:")) if (m.get(k)?.from && k !== `focus:${S.day}`) put([k, stopped(m.get(k))]); }

// ---------- to-dos ----------
export function addTodo() {
  editor({ title: "Add a to-do", max: MAX.thought, long: true, keep: "todo", actions: [{ name: "Add", do: (text) => {
    const room = m.todos(S.day).length < 3;
    if (!put([newId("todo"), { text, made: S.day, day: room ? S.day : null, done: null }])) return false;
    app.render(false); toast(room ? "Added to today." : "Added for later.");
  } }] });
}
function editTodo({ key, ...t }) {
  const today = m.todos(S.day).some((x) => x.key === key), save = (v) => put([key, v]) && app.render(false);
  const move = today ? { name: "Move to later", do: (text) => save({ ...t, text, day: null, done: null }) }
    : { name: "Move to today", do: (text) => { if (m.todos(S.day).length >= 3) { toast("Three is enough for today. Move one to later first."); return false; } return save({ ...t, text, day: S.day }); } };
  editor({ title: "To-do", value: t.text, max: MAX.thought, long: true, actions: [{ name: "Save", do: (text) => save({ ...t, text }) }, move,
    { name: "Remove", quiet: true, empty: true, do: () => { const r = save({ ...t, gone: true }); if (r !== false) toast("Removed.", () => save(t)); return r; } }] });
}
export function todoList() {
  const now = m.todos(S.day), later = m.laterTodos(S.day);
  return { node: el("div", { class: "view" }, el("div", { class: "upper page" }, bar("To-dos", () => go("todo")), heading("All to-dos"),
    el("h2", {}, "Today, three at most"), now.length ? now.map((t) => row(t.text, t.done && "Done", () => editTodo(t))) : el("p", {}, "Nothing for today."),
    el("h2", {}, "Later"), later.length ? later.map((t) => row(t.text, null, () => editTodo(t))) : el("p", {}, "Nothing waiting."),
    button("alt", "Add a to-do", addTodo))) };
}

// ---------- doing one thing ----------
function choose(a) {
  const now = m.pick(S.day, a);
  sheet(`What counts for ${a} today?`, el("div", { role: "radiogroup", "aria-labelledby": "sheet-title" },
    m.choices(a).map((c) => tick(c, c === now, () => { if (put([`pick:${S.day}`, { ...m.get(`pick:${S.day}`), [a]: c }])) { closeSheet(); app.render(false); } }, { role: "radio" }))),
    button("plain", "Change this list", () => { closeSheet(); go("settings"); }));
}
const BODY_NOTE = { Physio: "The exercises you were given.", Rest: "Rest on purpose counts." };
export function doing(k) {
  const ran = focusMinutes(m.get(`focus:${S.day}`), Date.now()) > 0 || timerRunning();
  const x = m.day(S.day), done = x.done.includes(k), line = (t) => el("p", {}, done ? "Done today." : t), project = m.project()?.name;
  const task = m.task(S.day), pick = k === "body" || k === "mind" ? m.pick(S.day, k) : "", now = m.todos(S.day), open = now.filter((t) => !t.done).length, later = m.laterTodos(S.day).length;
  const choice = (note) => [heading(pick), line(note), !done && button("plain", "Change", () => choose(k), { "aria-label": `Change what counts for ${k}` })];
  const parts = {
    focus: () => [project && project !== task && el("p", { class: "over" }, project), heading(task), (!done || ran) && [el("p", { class: "big", id: "time" }), el("p", { class: "unit", id: "unit" })], // finished without the timer: show no minutes that were not worked
      done ? line() : el("div", { class: "pair" }, ran && button("plain", timerRunning() ? "Pause" : "Start timer", timer, { "data-key": "timer" }), button("plain", "Change", changeTask, { "aria-label": "Change today's task" }))],
    body: () => choice(BODY_NOTE[pick] || "At your own pace."), mind: () => choice("Two minutes is enough."),
    todo: () => [el("h1", { class: "sr", tabindex: "-1" }, "To-dos"),
      el("div", { class: "strike" }, now.map(({ key, ...t }) => tick(t.text, t.done, () => { if (put([key, { ...t, done: t.done ? null : S.day }])) app.render(false); }, { disabled: done, "data-key": key }))),
      (done || !now.length) && line("One small thing is enough."),
      el("div", { class: "pair" }, !done && now.length > 0 && now.length < 3 && button("plain", "Add", addTodo), button("plain", later ? `All to-dos (${later} later)` : "All to-dos", () => go("todos"), { "aria-label": "All to-dos" }))],
  };
  const blocked = k === "todo" && !done ? open && `${open} still to tick` : "";
  const act = done ? button("alt wide", "Undo", () => { if (put([`done:${S.day}:${k}`, false])) { app.render(); say(`${NAME[k]} undone.`); $(".hold")?.focus({ preventScroll: true }); } })
    : k === "todo" && !now.length ? button("go", "Add one to-do", addTodo)
    : [k === "focus" && !ran && button("go", "Start timer", timer, { "data-key": "timer" }), hold(k, blocked), el("span", { class: "sr", id: "hh" }, "Press and hold. With a screen reader, activate twice.")];
  const side = x.done.length >= 2 && !x.rest && !app.large; // the figure may stand up beside the words
  return { goal: goalNow(), node: el("div", { class: "view" },
    el("div", { class: `upper ${side ? "narrow" : ""}` }, back("Today", () => go("home")), el("div", { class: `words ${!side && (pick || task).length > 30 ? "full" : ""}` }, parts[k]())), el("div", { class: `act ${k === "focus" && !ran && !done ? "two" : ""}` }, act)) };
}

// ---------- finishing ----------
export function markDone(k) {
  const day = S.day, pairs = [];
  if (k === "focus") pairs.push([`focus:${day}`, stopped(focusNow())]);
  if (k === "body" || k === "mind") pairs.push([`pick:${day}`, { ...m.get(`pick:${day}`), [k]: m.pick(day, k) }]);
  if (!m.get(`start:${day}`)) pairs.push([`start:${day}`, true]);
  return put(...pairs, [`done:${day}:${k}`, true]);
}
// The finger that finished an area must not also press the Undo that replaces the button.
let swallow = false, pressed = null;
export const isHolding = () => !!pressed;
export const stopHolding = () => pressed?.();
addEventListener("pointerdown", () => { swallow = false; }, true);
addEventListener("click", (e) => { if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); } }, true);
addEventListener("keydown", (e) => { if (e.repeat && e.target.closest?.("button")) e.preventDefault(); }, true);

function hold(k, blocked) {
  const HOLD = 1600, label = el("span", {}, blocked || "Hold to finish"), day = m.day(S.day), to = day.rest ? -14 : (day.done.length + 2) * 14;
  let raf = 0, t0 = 0, wait = 0, long = false, armed = 0;
  const b = el("button", { type: "button", class: "go hold", "aria-disabled": blocked ? "true" : null, "aria-describedby": "hh", "data-key": "hold" }, el("i"), label);
  const word = (t, ms) => { label.textContent = t; clearTimeout(wait); if (ms) wait = setTimeout(() => { label.textContent = "Hold to finish"; }, ms); };
  const finish = () => {
    const ok = markDone(k); app.render(); if (!ok) return;
    const x = m.day(S.day); say(`${NAME[k]} done. The figure is ${POSE[x.rest ? 6 : x.level]}.`); $('[data-key="Undo"]')?.focus({ preventScroll: true });
  };
  const up = () => {
    if (!pressed) return;
    pressed = null; cancelAnimationFrame(raf); b.style.setProperty("--p", 0); figure.move(700);
    long = performance.now() - t0 > 350; if (long) { armed = 0; word("Keep holding", 1500); say("Not finished. Keep holding."); }
  };
  const down = (pointer) => {
    if (pressed || blocked) return;
    pressed = up; t0 = performance.now(); const pose = figure.holding(), end = to >= 56 && $(".tight") ? 46 : to; word("Hold to finish");
    (function f(t) {
      if (!pressed) return;
      const q = Math.min(1, Math.max(0, (t - t0) / HOLD)); b.style.setProperty("--p", q); pose(q, end); // beside wide words it only stands up once they have moved
      if (q < 1) raf = requestAnimationFrame(f); else { pressed = null; swallow = pointer; finish(); }
    })(t0);
  };
  // Without holding: two separate taps, which is all VoiceOver sends. A quick double tap by accident does nothing.
  const tapped = () => {
    if (blocked) return;
    if (long) { long = false; return; }
    const now = performance.now();
    if (armed && now - armed < 400) return;
    if (armed && now - armed < 6000) return finish();
    armed = now; word("Tap again, or hold", 6000); say("Activate again to finish.");
  };
  b.onpointerdown = (e) => { if (!e.button) { b.setPointerCapture(e.pointerId); down(true); } };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = b.onblur = up;
  b.oncontextmenu = (e) => e.preventDefault();
  b.onkeydown = (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) down(false); } };
  b.onkeyup = (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (pressed || blocked) { up(); tapped(); } } };
  b.onclick = tapped;
  return b;
}

// ---------- the evening's list of what got done ----------
export const areaRows = () => el("div", { class: "areas" }, AREAS.map((k) => {
  const done = m.day(S.day).done.includes(k), min = m.minutes(S.day, Date.now());
  return button("", [el("b", {}, NAME[k]), " " + (done ? (k === "focus" && min ? `${min} min` : "done") : "not yet")], () => {
    if (done ? put([`done:${S.day}:${k}`, false]) : markDone(k)) { app.render(); say(`${NAME[k]} ${done ? "not done" : "done"}.`); }
  }, { role: "checkbox", "aria-checked": String(done), "aria-label": NAME[k], "data-key": "area " + k });
}));
