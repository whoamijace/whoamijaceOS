// More: ideas, projects, habits, settings, and someone to talk to. Also the first setup.
import { bar, el, button, back, row, tick, icon, sheet, sheetOpen, toast, editor, closeSheet, draft } from "./ui.js";
import { S, m, db, app, go, put, newId } from "./state.js";
import { BODY, MIND, PROJECTS, MAX } from "./lib/model.js";
import { clock, format } from "./lib/day.js";
import { heading } from "./screens.js";
import { ideaToTodo } from "./year.js";

const page = (from, to, title, ...kids) => ({ node: el("div", { class: "view" }, el("div", { class: "upper page" }, bar(from, () => go(to)), heading(title), kids)) });
const redraw = (pairs) => { if (!put(...pairs)) return false; app.render(false); };
const secondField = (title, value, max) => { const f = el("input", { "aria-label": title, maxlength: max, autocomplete: "off", value }); return [f, [el("p", { "aria-hidden": "true" }, title), f]]; };

export const talkRow = () => button("plain", "Talk to someone", talk);
function talk() {
  const link = (href, text) => el("a", { class: "row", href }, el("span", {}, text), icon("next"));
  sheet("Talk to someone", el("p", {}, "You can call or text 988 at any hour, for any reason. It's free and private."),
    link("tel:988", "Call 988"), link("sms:988", "Text 988"), el("p", {}, "If you are in immediate danger, call 911."), link("tel:911", "Call 911"));
}
export function capture() {
  editor({ title: "Write it down", label: "A thought", max: MAX.thought, long: true, keep: "thought", actions: [{ name: "Save", do: (text) => {
    if (!put([newId("idea"), { text, made: S.day }])) return false;
    if (S.view === "ideas") app.render(false);
    toast("Saved in Ideas.");
  } }] });
}
export function more() {
  const n = m.ideas().length, now = m.project();
  return page("Today", "home", "More", row("Ideas", n ? `${n} saved` : null, () => go("ideas")), row("Projects", now && `Now: ${now.name}`, () => go("projects")), row("Habits", null, () => go("habits")),
    !m.day(S.day).closed && row("Close the day", null, () => { S.evening = true; go("home"); }), row("Settings", null, () => go("settings")), talkRow());
}

// ---------- ideas ----------
function editIdea(idea) {
  const { key, ...v } = idea, save = (x) => redraw([[key, x]]);
  editor({ title: format(idea.made), label: "Idea", value: idea.text, max: MAX.thought, long: true, actions: [{ name: "Save", do: (text) => save({ ...v, text }) },
    { name: "Make it a to-do", do: (text) => ideaToTodo({ ...idea, text }) },
    { name: "Remove", quiet: true, empty: true, do: () => { if (save({ ...v, gone: true }) === false) return false; toast("Removed.", () => save(v)); } }] });
}
export const ideas = () => page("More", "more", "Ideas", m.ideas().length ? m.ideas().map((i) => row(i.text, format(i.made), () => editIdea(i))) : el("p", {}, "Nothing here yet. Tap the plus on any screen to write one down."), button("alt", "Write one down", capture));

// ---------- projects ----------
function makeCurrent(key) {
  if (redraw(m.only(key)) === false) return false;
  const next = m.get(key).next;
  if (next) sheet("Start with this today?", el("p", {}, el("b", {}, next)), el("div", { class: "buttons" },
    button("go", "Use it today", () => { if (put([`focus:${S.day}`, { min: null, ...m.get(`focus:${S.day}`), task: next }])) { closeSheet(); toast("It's today's focus."); } }), button("alt", "Not now", closeSheet)));
}
function editProject({ key, ...v }) {
  const [next, second] = secondField("Next step, if you know it", v.next, MAX.line), both = (name) => redraw([[key, { ...v, name, next: next.value.trim() }]]);
  editor({ title: v.now ? "Current project" : "Project", label: "Name", value: v.name, max: MAX.project, second, actions: [{ name: "Save", do: both },
    ...(v.now ? [] : [{ name: "Make it current", do: (name) => (both(name) === false ? false : makeCurrent(key)) },
      { name: "Put away", quiet: true, empty: true, do: () => { if (redraw([[key, { ...v, gone: true }]]) === false) return false; toast("Put away.", () => redraw([[key, v]])); } }])] });
}
export function projects() {
  const away = db.keys("project:").map((key) => ({ key, ...m.get(key) })).filter((p) => p.gone);
  return page("More", "more", "Projects", el("p", {}, "One at a time. The others wait here."), m.projects().map((p) => row(p.name, [p.now && "Current", p.next && `Next: ${p.next}`].filter(Boolean).join(". "), () => editProject(p))),
    button("alt", "Add a project", () => editor({ title: "New project", label: "Name", max: MAX.project, actions: [{ name: "Add", do: (name) => redraw([[newId("project"), { name, now: !m.project() }]]) }] })),
    away.length > 0 && el("details", {}, el("summary", {}, `Put away (${away.length})`), away.map(({ key, ...p }) => row(p.name, "Bring back", () => redraw([[key, { ...p, gone: false, now: false }]])))));
}

// ---------- habits: one at a time ----------
const said = (h) => `After I ${h.after}, I ${h.do}`;
const begin = (key) => redraw([...m.habits().filter((h) => h.state === "now" && h.key !== key).map(({ key: k, ...h }) => [k, { ...h, state: "later" }]), [key, { ...m.get(key), state: "now" }]]);
function editHabit({ key, ...h }) {
  const [act, second] = secondField("I…", h.do, MAX.habit), other = h.when === "night" ? "morning" : "night";
  const save = (after, when) => { const what = act.value.trim(); if (!what) { toast("Write what you will do."); return false; } return redraw([[key, { ...h, after, do: what, when }]]); };
  editor({ title: "After I…", value: h.after, max: MAX.habit, second, actions: [{ name: "Save", do: (after) => save(after, h.when) }, { name: other === "night" ? "Move to evening" : "Move to morning", do: (after) => save(after, other) },
    ...(h.state === "now" ? [] : [{ name: "Build this one now", quiet: true, do: (after) => (save(after, h.when) === false ? false : begin(key)) }])] });
}
export function habits() {
  const all = m.habits(), now = all.find((h) => h.state === "now"), easy = all.filter((h) => h.state === "easy"), later = all.filter((h) => h.state === "later");
  const fold = (name, list) => list.length > 0 && el("details", {}, el("summary", {}, `${name} (${list.length})`), list.map((h) => row(said(h), null, () => editHabit(h))));
  return page("More", "more", "One habit at a time", now ? [row(said(now), now.when === "night" ? "In the evening" : "In the morning", () => editHabit(now)),
    button("alt", "This feels easy now", () => { const { key, ...h } = now; if (redraw([[key, { ...h, state: "easy" }]]) !== false) toast("It's yours now."); })]
    : later.length ? [el("p", {}, "Ready for the next one?"), el("p", { class: "lead" }, said(later[0])), button("go", "Start this one", () => begin(later[0].key)), el("p", {}, "Or stay here as long as you like.")] : el("p", {}, "Every one of these feels easy now."),
    fold("Feels easy", easy), fold("Waiting", now ? later : later.slice(1)));
}

// ---------- settings ----------
const all = () => ({ morning: null, evening: null, body: BODY, mind: MIND, ...m.get("settings") });
const DEFAULT = { morning: "07:30", evening: "21:30" };
async function call(path, body) {
  const r = await fetch(path, { ...(body && { method: "POST", headers: { "x-getup": "1", "content-type": "application/json" }, body: JSON.stringify(body) }), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw Object.assign(new Error(path + " " + r.status), { status: r.status });
  return r.json();
}
// A reminder is On only when this phone is known to the PC. "push" is remembered next to the drafts.
let trouble = "";
const FAILED = "This phone could not be registered for reminders, so they may not arrive. Check that your computer is on, then open Get Up again.";
const canPush = () => "PushManager" in window && "Notification" in window;
const registered = () => canPush() && Notification.permission === "granted" && !!draft.get("push");
async function register() {
  const { key } = await call("/api/push/key"), { pushManager } = await navigator.serviceWorker.ready;
  const applicationServerKey = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  let sub = await pushManager.getSubscription();
  const made = sub?.options?.applicationServerKey;
  if (made && String(new Uint8Array(made)) !== String(applicationServerKey)) { draft.set("push", ""); await sub.unsubscribe(); sub = null; } // the PC has a new key: the old one is of no use
  if (!sub) { draft.set("push", ""); sub = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey }); }
  await call("/api/push/subscribe", { subscription: sub.toJSON(), tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
  draft.set("push", "on"); trouble = "";
}
const failed = (e) => { trouble = FAILED; if (e.status) draft.set("push", ""); }; // refused by the PC; with the PC off, an earlier registration still stands
// On every opening: subscriptions can disappear by themselves, so the phone registers again without a word.
export async function keepReminders() {
  const { morning, evening } = all(); if (!(morning || evening) || !canPush() || Notification.permission !== "granted") return;
  const before = `${registered()}${trouble}`;
  try { await register(); } catch (e) { failed(e); }
  if (S.view === "settings" && before !== `${registered()}${trouble}` && !sheetOpen() && document.activeElement?.tagName !== "INPUT") app.render(false);
}
// True when this phone can receive reminders. Asks for permission, so it is only called from a tap.
async function allowReminders() {
  if (!canPush()) { toast("Reminders work once Get Up is on your Home Screen. In Safari, tap Share, then Add to Home Screen, and open it from there."); return false; }
  if (await Notification.requestPermission() !== "granted") { toast("Notifications are off for Get Up. You can allow them in the iPhone's Settings, under Notifications."); return false; }
  try {
    await register();
    return true;
  } catch (e) { failed(e); app.render(false); toast("Reminders could not be turned on. Check that your computer is on, then try again."); return false; }
}
async function test() {
  if (!(await allowReminders())) return;
  try { toast((await call("/api/push/test", {})).ok ? "Sent. It should arrive in a moment." : "It was not sent. Try turning the reminder off and on."); }
  catch { toast("Your computer can't be reached right now."); }
}
function reminder(kind) {
  const time = all()[kind], on = !!time && registered(), name = kind === "morning" ? "Morning reminder" : "Evening reminder";
  const t = el("input", { type: "time", "aria-label": name + " time", value: time || DEFAULT[kind], onchange: () => { if (all()[kind] && t.value) put(["settings", { ...all(), [kind]: t.value }]); } });
  return el("div", { class: "time" }, el("label", {}, name), t, button("switch", on ? "On" : "Off", async () => {
    if (!on && !(await allowReminders())) return;
    redraw([["settings", { ...all(), [kind]: on ? null : t.value || DEFAULT[kind] }]]);
  }, { role: "switch", "aria-checked": String(!!on), "aria-label": name, "data-key": "switch " + kind }));
}
function choiceList(a) {
  const now = all()[a], save = (next) => redraw([["settings", { ...all(), [a]: next }]]);
  return [el("h2", {}, `What counts for ${a}`), now.map((c, i) => row(c, null, () => editor({ title: "Change this choice", value: c, max: MAX.choice, actions: [{ name: "Save", do: (t) => save(now.map((x, j) => (j === i ? t : x))) },
    ...(now.length > 1 ? [{ name: "Remove", quiet: true, empty: true, do: () => save(now.filter((_, j) => j !== i)) }] : [])] }))),
  now.length < 8 && button("plain", `Add to ${a}`, () => editor({ title: "Add a choice", max: MAX.choice, actions: [{ name: "Add", do: (t) => save([...now, t]) }] }))];
}
async function saveCopy() {
  const text = JSON.stringify(Object.fromEntries(db.keys("").sort().map((k) => [k, m.get(k)])), null, 2), name = `get-up-${S.day}.json`, file = new File([text], name, { type: "application/json" });
  if (matchMedia("(pointer:coarse)").matches && navigator.canShare?.({ files: [file] })) try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === "AbortError") return; }
  const href = URL.createObjectURL(file), a = el("a", { href, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(href), 60000);
}
const pad = (n) => String(n).padStart(2, "0");
function backupWords({ at, second }) {
  if (!at) return "No backup yet.";
  const d = new Date(at), ago = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return x.toDateString() === d.toDateString(); };
  const when = ago(0) ? "today" : ago(1) ? "yesterday" : new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "long" }).format(d);
  return `Last backup ${when} ${pad(d.getHours())}:${pad(d.getMinutes())}.${second === false ? " The second copy did not work." : ""}`;
}
let backup = "Looking for the last backup.";
export function settings() {
  const { unsent, lastOk } = db.status(), line = el("p", {}, backup), { morning, evening } = all();
  call("/api/health").then((h) => { backup = backupWords(h.backup); }).catch(() => { backup = "The last backup can't be checked while your computer is out of reach."; }).then(() => { line.textContent = backup; });
  return page("More", "more", "Settings", reminder("morning"), reminder("evening"), trouble ? el("p", { role: "status" }, trouble) : (morning || evening) && !registered() && el("p", {}, "Reminders are not on for this phone yet."), button("plain", "Send a test reminder", test), choiceList("body"), choiceList("mind"),
    el("h2", {}, "Your data"), el("p", {}, lastOk ? `Last synced with your computer at ${clock(new Date(lastOk))}.` : "Not synced since you opened the app."), line,
    unsent > 0 && el("p", {}, `${unsent} ${unsent === 1 ? "change is" : "changes are"} safe on this phone, waiting to be sent.`),
    button("plain", "Sync now", async () => { const ok = await db.sync(); if (S.view === "settings") app.render(false); toast(ok ? "Synced." : "Your computer can't be reached right now. Everything is safe on this phone."); }),
    button("alt", "Save a copy of everything", saveCopy), el("h2", {}, "Any time"), talkRow());
}

// ---------- the first opening ----------
const A = { step: 0, project: PROJECTS[0], own: "", body: new Set(BODY), mind: new Set(MIND), after: "" };
function finish() {
  navigator.storage?.persist?.().catch(() => {});
  if (put(...m.seed(S.day, { project: A.own.trim() || A.project, body: BODY.filter((c) => A.body.has(c)), mind: MIND.filter((c) => A.mind.has(c)), after: A.after.trim() }))) go("home");
}
export function setup() {
  const to = (n) => { A.step = n; app.render(); }, next = () => (A.step === 4 ? finish() : to(A.step + 1));
  const view = (line, upper, act) => ({ goal: 0, line, node: el("div", { class: "view" }, el("section", { class: "upper" }, upper), el("div", { class: "act" }, act)) });
  if (!A.step) return view("One small thing is enough.", [heading("Welcome", "ask"), el("p", { class: "sr" }, "One small thing is enough.")],
    [el("button", { type: "button", class: "go", onclick: next }, "Set up", el("span", { class: "s" }, "Four questions, one minute")), button("alt", "Skip", finish)]);
  const many = (set, choices) => choices.map((c) => tick(c, set.has(c), () => { if (!set.delete(c)) set.add(c); app.render(false); }));
  const field = (label, hint, value, max, on) => el("input", { class: "box", "aria-label": label, placeholder: hint, maxlength: max, value, autocomplete: "off", enterkeyhint: "done", oninput: (e) => on(e.target.value), onkeydown: (e) => { if (e.key === "Enter") next(); } });
  const marks = () => document.querySelectorAll("[role=radio]").forEach((r, i) => r.setAttribute("aria-checked", String(!A.own && PROJECTS[i] === A.project)));
  const [title, body, reset] = [
    () => ["What is your project right now?", [el("div", { role: "radiogroup", "aria-label": "Project" }, PROJECTS.map((p) => tick(p, !A.own && A.project === p, () => { A.project = p; A.own = ""; app.render(false); }, { role: "radio" }))), field("Another project", "Or something else", A.own, MAX.project, (t) => { A.own = t; marks(); })], () => { A.own = ""; A.project = PROJECTS[0]; }],
    () => ["What counts for body?", many(A.body, BODY), () => { A.body = new Set(BODY); }],
    () => ["What counts for mind?", many(A.mind, MIND), () => { A.mind = new Set(MIND); }],
    () => ["What do you do first every morning?", field("What you do first every morning", "Make coffee", A.after, MAX.habit, (t) => { A.after = t; }), () => { A.after = ""; }],
  ][A.step - 1]();
  return view(null, [back("Back", () => to(A.step - 1)), heading(title, "ask"), body], [button("go", A.step === 4 ? "Done" : "Next", next), button("alt", "Skip", () => { reset(); next(); })]);
}
// No records here and the PC cannot be reached. Starting a setup now could later overwrite what the PC has.
export const unreachable = (retry) => ({ goal: 0, node: el("div", { class: "view" }, el("section", { class: "upper recap" }, heading("Your computer can't be reached yet", "ask"), el("p", {}, "Get Up needs it once, to find your days. Check that it is on and that Tailscale is connected.")),
  el("div", { class: "act" }, button("go", "Try again", retry))) });
