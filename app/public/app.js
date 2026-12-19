// Starts the app, draws the current screen, and keeps the day, the records and the version up to date.
import { $, el, icon, button, say, calm, sheetOpen } from "./ui.js";
import { S, app, db, m, go, isEve, savingHere } from "./state.js";
import { NAME } from "./lib/model.js";
import { clock, dayOf, format } from "./lib/day.js";
import * as figure from "./figure.js";
import { home, goalNow, doing, todoList, tickTimer, timerRunning, closeOldTimers, isHolding, stopHolding } from "./screens.js";
import { evening, saveLeftovers } from "./evening.js";
import { year, week, sort, me, resetYear } from "./year.js";
import { more, ideas, projects, habits, settings, setup, unreachable, capture, keepReminders } from "./more.js";

const main = $("#main"), nav = $("#nav"), plus = $("#capture");
const SCREENS = { home: () => (isEve() ? evening() : home()), todos: todoList, year, week, sort, me, more, ideas, projects, habits, settings, setup, offline: () => unreachable(start) };
for (const k of ["body", "mind", "todo", "focus"]) SCREENS[k] = () => doing(k);
const UNDER = { todos: "todo", week: "year", sort: "year", me: "year" }; // which place in the bar a page belongs to
const LOW = ["todos", "more", "ideas", "projects", "habits"]; // today's figure stands low on these, where there is room
const early = () => S.view === "setup" || S.view === "offline";

function drawNav() {
  nav.hidden = plus.hidden = early(); if (early()) return;
  const done = m.day(S.day).done, here = UNDER[S.view] || S.view;
  nav.replaceChildren(...["body", "mind", "todo", "focus", "year"].map((k) => button(done.includes(k) ? "done" : "", [icon(k), icon("tick", "d"), el("span", {}, k === "year" ? "Year" : NAME[k]), done.includes(k) && el("span", { class: "sr" }, ", done")],
    () => { if (k === "year") resetYear(); go(k); }, { "aria-current": here === k ? "page" : null, "data-key": "nav " + k })));
}
let last = null, wasEve = null;
app.render = (motion = true) => {
  const key = document.activeElement?.dataset?.key, scroll = $(".upper")?.scrollTop, same = last === S.view;
  app.large = parseFloat(getComputedStyle(document.documentElement).fontSize) > 22; wasEve = isEve();
  const screen = SCREENS[S.view](); main.replaceChildren(screen.node); tickTimer(); drawNav(); // the timer's text must be there before anything is measured
  const upper = $(".upper"), act = $(".act"), wk = $(".wk"), floor = act ? act.offsetTop - 22 : screen.node.offsetHeight - 104, roof = () => upper.offsetTop + upper.offsetHeight;
  if (wk && app.large && floor - roof() < 200) wk.hidden = true; // very large text: the figure and the words come first, Year is still in the bar
  if (wk && !wk.hidden) wk.draw();
  const stage = screen.goal !== undefined, fits = (tight) => figure.fits(screen.goal, roof(), floor, app.large, tight);
  const tight = stage && !app.large && !fits(); if (tight) screen.node.classList.add("tight"); // a short phone: longer lines, smaller figure
  figure.show({ goal: 0, big: 0, onLying: null, ...screen, line: screen.line ?? null, visible: stage && fits(app.large || tight), roof: roof(), floor, large: app.large, tight: app.large || tight }, motion && stage);
  screen.after?.(); if (LOW.includes(S.view)) figure.standLow(goalNow());
  if (same && !motion) upper.scrollTop = scroll;
  const again = key && same && [...document.querySelectorAll("[data-key]")].find((b) => b.dataset.key === key);
  if (again) again.focus({ preventScroll: true }); else if (last && !sheetOpen()) $("h1")?.focus({ preventScroll: true });
  last = S.view;
};
plus.append(icon("plus")); plus.onclick = capture;

// ---------- time passing ----------
const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName); // anything left in a field is kept as a draft
const busy = () => sheetOpen() || typing() || isHolding() || S.view === "setup";
// After the PC has had a moment to send what it knows, so an answer saved there is not replaced.
async function leftovers() {
  await Promise.race([db.sync(), new Promise((ok) => setTimeout(ok, 3000))]);
  if (saveLeftovers() && !busy() && !early()) app.render(false);
}
function newDay() {
  if (dayOf(new Date()) === S.day) return false;
  S.day = dayOf(new Date()); S.evening = false; closeOldTimers(); resetYear(); leftovers();
  if (!early()) { S.view = "home"; app.render(); }
  return true;
}
function everySecond() {
  if (document.hidden || !last) return;
  if (!busy()) {
    if (newDay()) return;
    if (S.view === "home" && wasEve !== isEve()) app.render();
  }
  const c = $("#clock"), t = `${format(S.day, { weekday: "long" })} ${clock(new Date())}`; if (c && c.textContent !== t) c.textContent = t;
  tickTimer(); update();
}

// ---------- new versions ----------
let reg = null, waiting = false;
function update() { if (waiting && !busy() && !timerRunning()) { waiting = false; location.reload(); } }
if ("serviceWorker" in navigator) {
  let had = !!navigator.serviceWorker.controller; // false on the very first visit, which needs no reload
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (had) { waiting = true; update(); } had = true; });
  navigator.serviceWorker.register("/sw.js").then((r) => { reg = r; }, () => {});
}

// ---------- coming and going ----------
document.addEventListener("visibilitychange", () => {
  if (!last) return;
  if (document.hidden) { stopHolding(); figure.finishNow(); return; }
  matchTextSize(); if (!newDay() && !busy() && !early()) app.render(false);
  db.sync(); reg?.update().catch(() => {}); keepReminders();
});
addEventListener("online", () => db.sync()); // navigator.onLine is never trusted: every other moment simply tries
setInterval(() => { if (!document.hidden && db.status().unsent) db.sync(); }, 60000);
setInterval(everySecond, 1000);
addEventListener("storage", (e) => { if (e.key === "getup.v1") db.reload(); });
db.onChange(() => { if (!savingHere() && last && !busy() && !early()) app.render(false); }); // something arrived from the PC
let width = innerWidth;
addEventListener("resize", () => { // a phone keyboard only changes height: keep the typed line
  figure.size(); if (last && (innerWidth !== width || !typing()) && !busy()) app.render(false); width = innerWidth;
});
calm.addEventListener("change", () => figure.finishNow());

// Follow the iPhone's own text size. 17 is its normal body size.
function matchTextSize() {
  if (!CSS.supports("font", "-apple-system-body")) return;
  const p = el("span", { style: "font:-apple-system-body;position:absolute;visibility:hidden" }, "x"); document.body.append(p);
  document.documentElement.style.fontSize = `${Math.max(100, (parseFloat(getComputedStyle(p).fontSize) / 17) * 100)}%`; p.remove();
}

async function start() {
  if (m.get("first")) db.sync();
  else { say("One moment."); S.view = (await db.sync()) ? "setup" : "offline"; } // a new phone first asks the PC for his days
  if (m.get("first")) { S.view = "home"; closeOldTimers(); leftovers(); keepReminders(); navigator.storage?.persist?.().catch(() => {}); }
  app.render();
}
matchTextSize(); figure.size();
await figure.ready();
await start();
figure.fetchAll();
