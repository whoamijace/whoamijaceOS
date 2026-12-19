import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { makeStore } from "../app/lib/store.mjs";
import { createDb } from "../app/public/lib/db.js";
const mem = () => { const m = {}; return { m, getItem: (k) => m[k] ?? null, setItem: (k, v) => { m[k] = v; } }; };
const pc = async () => makeStore(await mkdtemp(path.join(os.tmpdir(), "getup-")));
const wire = (s, net) => async (b) => { if (!net.up) throw new Error("offline"); return JSON.parse(JSON.stringify(await s.sync(JSON.parse(JSON.stringify(b))))); };

test("works offline, survives closing, then catches up", async () => {
  const s = await pc(), net = { up: false }, box = mem();
  let a = createDb({ storage: box, send: wire(s, net) });
  a.set("line:2026-12-19", "Call the bank"); assert.equal(await a.sync(), false);
  a = createDb({ storage: box, send: wire(s, net) });
  assert.equal(a.get("line:2026-12-19"), "Call the bank"); assert.equal(a.status().unsent, 1);
  net.up = true; assert.equal(await a.sync(), true);
  assert.equal(s.get("line:2026-12-19"), "Call the bank"); assert.equal(a.status().unsent, 0);
});
test("a change made while sending is not lost", async () => {
  const s = await pc(), net = { up: true }, send = wire(s, net); let a, first = true;
  a = createDb({ storage: mem(), send: async (b) => { const r = await send(b); if (first) { first = false; a.set("x", "second"); } return r; } });
  a.set("x", "first"); await a.sync(); await a.sync();
  assert.equal(s.get("x"), "second"); assert.equal(a.get("x"), "second");
});
test("two devices agree", async () => {
  const s = await pc(), net = { up: true }, a = createDb({ storage: mem(), send: wire(s, net) }), b = createDb({ storage: mem(), send: wire(s, net) });
  a.set("todo:a", { text: "one" }); await a.sync(); await b.sync(); b.set("todo:a", { text: "two" }); await b.sync(); await a.sync();
  assert.equal(a.get("todo:a").text, "two");
});
test("the phone refills a PC that lost its data", async () => {
  const net = { up: true }, s1 = await pc(), s2 = await pc(); let s = s1;
  const a = createDb({ storage: mem(), send: (b) => wire(s, net)(b) });
  a.set("a", 1); a.set("b", 2); await a.sync(); s = s2; await a.sync();
  assert.equal(s2.get("a"), 1); assert.equal(s2.get("b"), 2);
});
test("a new phone gets everything back from the PC", async () => {
  const s = await pc(), net = { up: true }, a = createDb({ storage: mem(), send: wire(s, net) });
  a.set("a", 1); await a.sync(); const b = createDb({ storage: mem(), send: wire(s, net) }); await b.sync(); assert.equal(b.get("a"), 1);
});
test("full storage is reported, not hidden; damaged storage is kept", () => {
  const box = mem(), a = createDb({ storage: box, send: async () => { throw 0; } });
  a.set("a", 1); const ok = box.setItem; box.setItem = () => { throw new Error("full"); };
  assert.throws(() => a.set("a", 2)); assert.equal(a.get("a"), 1);
  box.setItem = ok; box.m["getup.v1"] = "{oops"; createDb({ storage: box, send: async () => { throw 0; } });
  assert.equal(box.m["getup.v1.damaged"], "{oops");
});
test("a restored PC and the phone both end up complete, even after new notes arrive first", async () => {
  const d = await mkdtemp(path.join(os.tmpdir(), "getup-")), d2 = await mkdtemp(path.join(os.tmpdir(), "getup-")), net = { up: true };
  let s = await makeStore(d); const a = createDb({ storage: mem(), send: (b) => wire(s, net)(b) });
  a.set("old", 1); await a.sync(); await s.backup("2026-12-19");
  for (const k of ["p", "q", "r"]) { a.set(k, k); await a.sync(); }
  await writeFile(path.join(d2, "store.json"), await readFile(path.join(d, "backups", "2026-12-19.json")));
  s = await makeStore(d2);
  for (const k of ["sa", "sb", "sc", "sd"]) await s.sync({ changes: [{ k, v: k, t: Date.now() }] });
  await a.sync();
  for (const k of ["p", "q", "r"]) assert.equal(s.get(k), k);
  for (const k of ["sa", "sb", "sc", "sd"]) assert.equal(a.get(k), k);
  assert.equal(a.status().unsent, 0);
});
test("a phone that was a day ahead still receives later edits", async () => {
  const s = await pc(), net = { up: true }, a = createDb({ storage: mem(), send: wire(s, net), now: () => Date.now() + 864e5 }), b = createDb({ storage: mem(), send: wire(s, net) });
  a.set("x", "one"); await a.sync(); await b.sync(); b.set("x", "two"); await b.sync(); await a.sync();
  assert.equal(a.get("x"), "two");
});
test("two open tabs do not drop each other's writes", async () => {
  const box = mem(), off = async () => { throw 0; }, a = createDb({ storage: box, send: off }), b = createDb({ storage: box, send: off });
  for (let i = 0; i < 20; i++) { a.set(`a:${i}`, i); b.set(`b:${i}`, i); }
  const c = createDb({ storage: box, send: off });
  assert.equal(c.keys("a:").length + c.keys("b:").length, 40);
});
test("storage cleared while open does not wipe what is on screen", () => {
  const box = mem(), a = createDb({ storage: box, send: async () => { throw 0; } });
  a.set("a", 1); delete box.m["getup.v1"]; a.set("b", 2);
  assert.equal(a.get("a"), 1); assert.equal(JSON.parse(box.m["getup.v1"]).items.a.v, 1);
});
test("two devices agree even when both edit while an answer is on its way", async () => {
  const s = await pc(), net = { up: true }, send = wire(s, net); let b, once = false;
  const a = createDb({ storage: mem(), send });
  b = createDb({ storage: mem(), send: async (x) => { const r = await send(x); if (once) { once = false; b.set("x", "B older"); } return r; }, now: () => 1000 });
  a.set("x", "A newer"); await a.sync(); once = true; await b.sync(); await b.sync();
  assert.equal(b.get("x"), s.get("x")); assert.equal(b.status().unsent, 0);
});
