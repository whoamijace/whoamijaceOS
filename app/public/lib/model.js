// What the records mean. Reads them through db; knows nothing about the screen.
import { addDays, format, focusMinutes } from "./day.js";

export const AREAS = ["focus", "body", "mind", "todo"];
export const NAME = { focus: "Focus", body: "Body", mind: "Mind", todo: "To-dos" };
export const LOW = { focus: "focus", body: "body", mind: "mind", todo: "to-dos" };
export const MAX = { line: 70, made: 140, project: 40, choice: 60, habit: 60, thought: 2000, me: 600 };
export const BODY = ["Physio", "Exercise I'm cleared for", "Rest"];
export const MIND = ["Explain one idea out loud for two minutes", "Sit quietly", "Read one page", "Picture who I'm becoming"];
export const PROJECTS = ["First video", "Mental Gym", "One startup in 2027", "AI for businesses", "Learn how AI works"];
const HABITS = [
  ["finish here", "charge my phone outside the bedroom", "night"],
  ["brush my teeth", "write three lines here", "night"],
  ["get out of bed", "drink a glass of water", "morning"],
  ["drink my water", "eat one protein food", "morning"],
  ["eat", "spend five minutes outside", "morning"],
  ["come back in", "read one page", "morning"],
];
const COUNT = ["None", "One", "Two", "Three", "All"];
export const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a.at(-1));
export const cap = (s) => s[0].toUpperCase() + s.slice(1);

export function makeModel(db) {
  const get = db.get;
  const all = (prefix) => db.keys(prefix + ":").map((key) => ({ key, ...get(key) })).filter((x) => !x.gone);
  // The first day he used this. When the phone's clock was wrong at setup it lies in the future: then the earliest day with a record counts.
  let early = null; // worked out once, until a record changes
  db.onChange?.(() => { early = null; });
  function first(today) {
    const f = get("first"); if (!f || f <= today) return f || today;
    if (early?.today !== today) early = { today, day: db.keys("").map((k) => /^(?:start|done|rest|closed|made|felt|line|focus|pick|did):(\d{4}-\d\d-\d\d)/.exec(k)?.[1]).filter((d) => d && d <= today).sort()[0] || today };
    return early.day;
  }

  function day(d) {
    const done = AREAS.filter((a) => get(`done:${d}:${a}`));
    const x = { done, rest: !!get(`rest:${d}`), started: !!get(`start:${d}`) || done.length > 0, closed: !!get(`closed:${d}`),
      made: get(`made:${d}`) || "", felt: get(`felt:${d}`) || "", line: get(`line:${d}`) || "" };
    x.used = x.rest || x.started || x.closed || !!(x.made || x.felt || x.line);
    x.level = done.length ? done.length + 1 : x.started ? 1 : 0; // 0 lying, 5 standing tall
    return x;
  }

  // How one day looks in the week and the year. k is an area, or "all".
  function mark(d, today, k = "all") {
    if (d < first(today) || d > today) return null; // before the first use there is nothing to miss
    const x = day(d), hit = k === "all" ? x.done.length > 0 : x.done.includes(k), rest = x.rest && !(k !== "all" && hit);
    const open = d === today && !x.closed && !x.rest && (k === "all" ? x.done.length < 4 : !hit);
    return { rest, open, hit, missed: !hit && !rest && !open && !(k === "all" && x.started), pose: rest ? 6 : k === "all" ? x.level : hit ? 5 : 0 };
  }
  const isBack = (m, k) => !!m && (m.hit || (k === "all" && m.rest));
  // The day he came back after the miss on d, or null.
  function backOn(d, today, k = "all") {
    for (let i = addDays(d, 1); i <= today; i = addDays(i, 1)) if (isBack(mark(i, today, k), k)) return i;
    return null;
  }
  // Missed days in a row just before d, when d itself is a return.
  function gapBefore(d, today, k = "all") {
    let n = 0;
    if (isBack(mark(d, today, k), k)) for (let i = addDays(d, -1); mark(i, today, k)?.missed; i = addDays(i, -1)) n++;
    return n;
  }
  const ofFour = (n) => `${COUNT[n]}${n === 4 ? " four" : " of four"}`;

  // Leads with what happened, never with a miss.
  function morning(today) {
    if (first(today) >= today) return "Welcome";
    const y = day(addDays(today, -1));
    if (y.rest) return "You rested yesterday";
    if (y.done.length) return ofFour(y.done.length) + " yesterday";
    if (y.started) return "You started yesterday";
    return y.used ? "You checked in yesterday" : "Good to see you back";
  }
  function headline(today) {
    const x = day(today), left = AREAS.filter((a) => !x.done.includes(a));
    if (x.rest) return "Rest day";
    if (!x.started) return morning(today);
    if (!x.done.length) return "You started";
    return left.length > 1 ? cap(list(x.done.map((a) => LOW[a]))) + " done" : left.length ? "All but " + LOW[left[0]] : "All done";
  }
  function evening(today) {
    const x = day(today), n = x.done.length;
    if (x.rest) return "Rest day";
    if (n) return ofFour(n) + " done";
    return x.closed ? "Today is closed" : first(today) === today ? "Welcome" : "Nothing marked yet";
  }
  function about(d, today, k = "all") {
    const m = mark(d, today, k), x = day(d);
    if (!m) return "Nothing here yet.";
    const what = k !== "all" ? m.hit && `${NAME[k]} done.` : x.done.length === 4 ? "All four done." : x.done.length > 0 && cap(list(x.done.map((a) => LOW[a]))) + " done.";
    const back = m.missed && backOn(d, today, k);
    return [(d === today ? "Today" : format(d)) + ".", m.rest && "Rest day.", what,
      !what && !m.rest && (m.open ? "Not finished yet." : !m.missed ? "Started." : k === "all" ? "Nothing finished." : `No ${LOW[k]} this day.`),
      back && `Back on ${format(back)}.`, gapBefore(d, today, k) > 1 && "Back on this day.", k === "all" && x.made && `Made: ${x.made}`].filter(Boolean).join(" ");
  }

  // ---- projects, focus ----
  const projects = () => all("project").sort((a, b) => (b.now ? 1 : 0) - (a.now ? 1 : 0) || a.name.localeCompare(b.name));
  const project = () => projects().find((p) => p.now);
  // Today's task: what he typed today, or last night's "first tomorrow", or the project itself.
  const task = (d) => get(`focus:${d}`)?.task || day(addDays(d, -1)).line || project()?.name || "One small thing";
  const minutes = (d, now) => Math.floor(focusMinutes(get(`focus:${d}`), now));
  // The changes that make one project the only current one.
  const only = (key) => projects().filter((p) => !!p.now !== (p.key === key)).map(({ key: k, ...v }) => [k, { ...v, now: k === key }]);

  // ---- to-dos and ideas ----
  const byMade = (a, b) => (a.made < b.made ? -1 : a.made > b.made ? 1 : 0);
  const todos = (d) => all("todo").filter((t) => t.day === d && (!t.done || t.done === d)).sort(byMade).slice(0, 3);
  function laterTodos(d) { const now = new Set(todos(d).map((t) => t.key)); return all("todo").filter((t) => !t.done && !now.has(t.key)).sort(byMade); }
  const doneTodos = (d) => all("todo").filter((t) => t.done === d);
  const ideas = () => all("idea").sort((a, b) => byMade(b, a));
  const unsorted = () => all("idea").filter((i) => !i.sorted).sort(byMade); // oldest first

  // ---- choices and habits ----
  const choices = (a) => { const c = get("settings")?.[a]; return c?.length ? c : a === "body" ? BODY : MIND; };
  function pick(d, a) { // today's choice, or the last one he made if it is still on the list
    const now = get(`pick:${d}`)?.[a]; if (now) return now;
    const last = db.keys("pick:").filter((k) => k < `pick:${d}`).sort().reverse().map((k) => get(k)?.[a]).find(Boolean), options = choices(a);
    return options.includes(last) ? last : options[0];
  }
  const habits = () => all("habit").sort((a, b) => a.order - b.order);
  const habit = (when) => habits().find((x) => x.state === "now" && x.when === when);

  // Everything a first day needs. `first` is last, so a half-saved setup simply runs again.
  function seed(today, { project = PROJECTS[0], body = BODY, mind = MIND, after = "" } = {}) {
    return [...[...new Set([...PROJECTS, project])].map((name, i) => [`project:${i + 1}`, { name, now: name === project }]),
      ...HABITS.map(([a, d, when], i) => [`habit:${i + 1}`, { after: i === 2 && after ? after : a, do: d, when, order: i + 1, state: i ? "later" : "now" }]),
      ["settings", { morning: null, evening: null, body: body.length ? body : BODY, mind: mind.length ? mind : MIND }], ["first", today]];
  }
  return { get, first, day, mark, backOn, gapBefore, headline, evening, about, projects, project, only, task, minutes, todos, laterTodos, doneTodos, ideas, unsorted, choices, pick, habits, habit, seed };
}
