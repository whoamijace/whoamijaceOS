// The evening: one question per screen. Every answer is saved as he goes, so he can leave and come back.
import { $, el, button, back, draft, remember, say } from "./ui.js";
import { S, m, app, go, put } from "./state.js";
import { MAX } from "./lib/model.js";
import { isEvening, sundayFor, weekday } from "./lib/day.js";
import { isLying } from "./figure.js";
import { heading, clockRow, habitTick, areaRows } from "./screens.js";
import { talkRow } from "./more.js";

const ASK = {
  made: ["What did you make or move forward?", "One line", MAX.made],
  felt: ["How did today feel?", "If you like", MAX.made],
  line: ["What's first tomorrow?", "After coffee, I…", MAX.line],
};
const steps = () => ["recap", "made", "felt", "line", ...(m.habit("night") ? ["habit"] : [])];
const where = () => { const [d, s] = (draft.get("evening") || "").split(" "); return d === S.day && steps().includes(s) ? s : "recap"; };
const at = (s) => { draft.set("evening", `${S.day} ${s}`); app.render(); };

// Answers typed but never sent belong to the day they were typed on. Sending clears the draft, so what is left is always newer than what was sent.
export function saveLeftovers() {
  let any = false;
  for (const k of draft.keys()) {
    const [kind, d] = k.split("."), week = kind === "week", name = `${kind}:${d}`;
    if (!(kind in ASK || week) || !(d < (week ? sundayFor(S.day, m.first(S.day)) : S.day))) continue;
    const text = draft.get(k).trim(), saved = week ? m.get(name)?.text : m.get(name);
    if (text && text !== saved && !put([name, week ? { text } : text])) return any;
    draft.set(k, ""); any = true;
  }
  return any;
}

function lieDown() {
  if (!put([`closed:${S.day}`, true])) return;
  draft.set("evening", ""); document.activeElement?.blur(); app.render(); say("The day is closed. The figure lies down.");
}
export function evening() {
  const x = m.day(S.day), step = where(), all = steps(), i = all.indexOf(step), beside = x.level >= 4 && !x.rest && !x.closed && !app.large;
  const view = (cls, upper, act) => ({ goal: x.closed ? 0 : x.rest ? -14 : x.level * 14, node: el("div", { class: "view" }, el("section", { class: `upper ${beside ? "narrow" : ""} ${cls}` }, upper), el("div", { class: "act" }, act)) });

  if (x.closed) {
    const change = () => button("alt wide", x.line ? "Change the line" : "Add a line", () => { if (put([`closed:${S.day}`, false])) { at("line"); $("form input")?.focus(); } });
    return { ...view("recap", [clockRow(), heading("Phone goes on its charger now."), el("p", {}, m.evening(S.day) + "."), x.line && el("p", { class: "sr" }, "First tomorrow: " + x.line), talkRow()], isLying() ? change() : el("p", { class: "carry" }, x.line)),
      line: x.line || "Good night.", onLying: () => $(".carry")?.replaceWith(change()) };
  }
  const next = () => (i === all.length - 1 ? lieDown() : at(all[i + 1]));
  if (step === "recap") return view("recap", [
    S.evening && !isEvening(new Date()) ? back("Today", () => { S.evening = false; app.render(); }) : clockRow(), heading(m.evening(S.day)),
    !x.rest && [areaRows(), el("p", { class: "s" }, "Tap one to change it.")],
    weekday(S.day) === 0 && !m.get(`week:${S.day}`) && button("plain", "Look back at the week", () => go("week"))],
    el("button", { type: "button", class: "go", "data-key": "close", onclick: next }, "Close the day", el("span", { class: "s" }, "About a minute")));

  const prev = back("Back", () => at(all[i - 1]));
  if (step === "habit") return view("", [prev, el("div", { class: "words" }, heading("Tonight's habit"), el("p", {}, "Tick it, or leave it."))], [habitTick(m.habit("night")), button("go", "Lie down", lieDown)]); // below the figure, so the words never touch it

  const [question, hint, max] = ASK[step], note = `${step}.${S.day}`, saved = x[step];
  const input = el("input", { "aria-label": question, placeholder: hint, maxlength: max, autocomplete: "off", enterkeyhint: "next", value: saved }), send = el("button", { "data-key": "next" });
  remember(input, note);
  const name = () => { const t = input.value.trim(); send.textContent = !t ? "Skip" : i === all.length - 1 ? "Lie down" : "Next"; send.className = t ? "" : "skip"; };
  input.addEventListener("input", name); name();
  const submit = (e) => {
    e.preventDefault(); const t = input.value.trim();
    if (t !== saved && !put([`${step}:${S.day}`, t])) return; // not saved: the words stay in the field
    draft.set(note, ""); next();
  };
  return view("", [prev, el("div", { class: `words ${beside ? "" : "full"}` }, heading(question))], el("form", { class: "compose glass", onsubmit: submit }, input, send));
}
