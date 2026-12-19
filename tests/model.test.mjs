import test from "node:test";
import assert from "node:assert/strict";
import { makeModel } from "../app/public/lib/model.js";
const T = "2026-12-19", Y = "2026-12-18";
const model = (o = {}) => { const d = { first: "2026-12-01", ...o }; return makeModel({ get: (k) => d[k], keys: (p) => Object.keys(d).filter((k) => k.startsWith(p)) }); };
const done = (day, ...a) => Object.fromEntries(a.map((k) => [`done:${day}:${k}`, true]));

test("the morning leads with what happened", () => {
  const says = (o) => model(o).headline(T);
  assert.equal(says({ first: T }), "Welcome"); assert.equal(says({}), "Good to see you back");
  assert.equal(says(done(Y, "body", "mind", "todo", "focus")), "All four yesterday"); assert.equal(says(done(Y, "body", "mind", "focus")), "Three of four yesterday"); assert.equal(says(done(Y, "body")), "One of four yesterday");
  assert.equal(says({ [`rest:${Y}`]: true }), "You rested yesterday"); assert.equal(says({ [`start:${Y}`]: true }), "You started yesterday"); assert.equal(says({ [`line:${Y}`]: "x" }), "You checked in yesterday");
});
test("days before the first use are nothing, not misses; a gap has a way back", () => {
  const m = model({ first: "2026-12-10", ...done("2026-12-11", "body"), ...done("2026-12-15", "focus"), "rest:2026-12-16": true });
  assert.equal(m.mark("2026-12-09", T), null); assert.equal(m.mark("2026-12-20", T), null);
  assert.equal(m.mark("2026-12-12", T).missed, true); assert.equal(m.backOn("2026-12-12", T), "2026-12-15"); assert.equal(m.gapBefore("2026-12-15", T), 3);
  assert.match(m.about("2026-12-12", T), /Nothing finished\. Back on Tue 15 December\./);
  assert.equal(m.mark("2026-12-16", T).missed, false); assert.equal(m.mark("2026-12-16", T).pose, 6); assert.equal(m.mark(T, T).open, true);
});
test("a first day in the future falls back to the earliest day with a record", () => {
  const f = { first: "2030-01-01" };
  assert.equal(model({ ...f, ...done("2026-12-12", "body"), ...done("2026-12-15", "mind"), "line:2031-01-01": "x" }).first(T), "2026-12-12");
  assert.equal(model(f).first(T), T); assert.equal(model({ ...done("2026-11-01", "body") }).first(T), "2026-12-01"); // a real first day is left alone
});
test("closed and empty days are said without scolding", () => {
  assert.equal(model({ [`closed:${T}`]: true }).evening(T), "Today is closed");
  assert.match(model().about(Y, T, "focus"), /No focus this day\./); assert.match(model().about(Y, T, "todo"), /No to-dos this day\./);
});
test("today's task: typed, then last night's line, then the project", () => {
  const p = { "project:1": { name: "First video", now: true } };
  assert.equal(model(p).task(T), "First video"); assert.equal(model({ ...p, [`line:${Y}`]: "Open the draft" }).task(T), "Open the draft");
  assert.equal(model({ ...p, [`line:${Y}`]: "a", [`focus:${T}`]: { task: "b" } }).task(T), "b");
});
test("at most three to-dos today; undone ones wait quietly", () => {
  const t = (day, more) => ({ text: "x", made: Y, day, done: null, ...more });
  const m = model({ "todo:1": t(T), "todo:2": t(T), "todo:3": t(T), "todo:4": t(T), "todo:5": t(Y), "todo:6": t(null), "todo:7": t(null, { gone: true }), "todo:8": t(Y, { done: Y }) });
  assert.equal(m.todos(T).length, 3); assert.equal(m.laterTodos(T).length, 3); assert.equal(m.doneTodos(Y).length, 1);
});
test("the last choice is remembered, unless it left the list", () => {
  const o = { [`pick:${Y}`]: { mind: "Sit quietly" } };
  assert.equal(model(o).pick(T, "mind"), "Sit quietly"); assert.equal(model({ ...o, settings: { mind: ["Read one page"] } }).pick(T, "mind"), "Read one page");
});
test("a first day has one current project and one habit", () => {
  const m = model(Object.fromEntries(makeModel({ get: () => null, keys: () => [] }).seed(T, { project: "My own" })));
  assert.equal(m.project().name, "My own"); assert.equal(m.projects().filter((p) => p.now).length, 1); assert.equal(m.habits().filter((h) => h.state === "now").length, 1);
  const after = Object.fromEntries(m.only("project:2")); assert.equal(after["project:2"].now, true); assert.equal(after["project:6"].now, false);
});
test("ideas are sorted oldest first", () => assert.deepEqual(model({ "idea:a": { text: "new", made: T }, "idea:b": { text: "old", made: Y }, "idea:c": { text: "seen", made: Y, sorted: true } }).unsorted().map((i) => i.text), ["old", "new"]));
