import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { due, dayOf } from "../app/lib/reminders.mjs";
import { makePush } from "../app/lib/push.mjs";
const at = (s) => new Date(s), state = (o) => (k) => ({ settings: { morning: "07:30", evening: "21:30" }, ...o })[k];

test("the day ends at 4 am", () => { assert.equal(dayOf(at("2026-12-20T03:59")), "2026-12-19"); assert.equal(dayOf(at("2026-12-20T04:00")), "2026-12-20"); });
test("morning reminder carries last night's line", () => assert.equal(due(at("2026-12-20T07:31"), state({ "line:2026-12-19": "Call the bank" })).body, "Call the bank"));
test("silent when not needed", () => {
  const D = "2026-12-20";
  assert.equal(due(at(`${D}T07:29`), state()), null);
  assert.equal(due(at(`${D}T07:31`), state({ [`start:${D}`]: true })), null);
  assert.equal(due(at(`${D}T07:31`), state({ [`rest:${D}`]: true })), null);
  assert.equal(due(at(`${D}T07:31`), state(), { morning: D }), null);
  assert.equal(due(at(`${D}T12:00`), state()), null);
  assert.equal(due(at(`${D}T21:31`), state({ [`line:${D}`]: "x" })), null);
  assert.equal(due(at(`${D}T21:31`), state({ [`closed:${D}`]: true })), null); // closed without writing a line
  assert.equal(due(at(`${D}T07:31`), () => undefined), null);
});
test("a reminder after midnight belongs to the day before", () => assert.equal(due(at("2026-12-20T00:31"), state({ settings: { evening: "00:30" } })).day, "2026-12-19"));
test("push: refuses strange addresses, drops dead phones", async () => {
  const d = await mkdtemp(path.join(os.tmpdir(), "getup-")), keys = { p256dh: "a", auth: "b" };
  const p = await makePush(d, async (s) => { if (s.endpoint.endsWith("dead")) throw Object.assign(new Error(), { statusCode: 410 }); });
  await assert.rejects(p.subscribe({ endpoint: "https://192.168.1.1/x", keys }));
  await assert.rejects(p.subscribe({ endpoint: "http://web.push.apple.com/x", keys }));
  await p.subscribe({ endpoint: "https://web.push.apple.com/live", keys }); await p.subscribe({ endpoint: "https://web.push.apple.com/dead", keys });
  assert.deepEqual(await p.notify({}), { ok: 1, errors: [] });
  assert.equal(p.count(), 1);
  assert.equal((await makePush(d)).key, p.key);
});
test("reminders follow the phone's time zone", () => {
  const now = new Date("2026-12-20T13:31:00Z"); // 7:31 in Chicago, 5:31 in Los Angeles
  assert.equal(due(now, state(), {}, "America/Chicago").kind, "morning");
  assert.equal(due(now, state(), {}, "America/Los_Angeles"), null);
  assert.equal(dayOf(new Date("2026-12-20T09:30:00Z"), "America/Chicago"), "2026-12-19");
});
test("a reminder that went out is remembered even if the file cannot be written", async () => {
  const d = await mkdtemp(path.join(os.tmpdir(), "getup-")), keys = { p256dh: "a", auth: "b" }; let n = 0;
  const p = await makePush(d, async () => { n++; });
  await p.subscribe({ subscription: { endpoint: "https://web.push.apple.com/x", keys }, tz: "Europe/Paris" });
  assert.equal(p.tz(), "Europe/Paris");
  await assert.rejects(p.subscribe({ subscription: { endpoint: "https://web.push.apple.com/x", keys }, tz: "Not/AZone" }));
  await mkdir(path.join(d, "push.json.tmp")); // writing now fails
  const r = await p.notify({}); assert.equal(r.ok, 1); assert.equal(r.errors.length, 1);
  await p.mark("morning", "2026-12-20").catch(() => {});
  assert.equal(p.sent.morning, "2026-12-20"); assert.equal(n, 1);
  assert.equal((await makePush(d)).key, p.key); // and the app still starts
});
test("a reminders file without its private key gets fresh keys and forgets old phones", async () => {
  const d = await mkdtemp(path.join(os.tmpdir(), "getup-p-"));
  await writeFile(path.join(d, "push.json"), JSON.stringify({ keys: { publicKey: "PUB" }, subs: [{ endpoint: "https://web.push.apple.com/x", keys: { p256dh: "a", auth: "b" } }], sent: {} }));
  const p = await makePush(d, async () => {});
  assert.notEqual(p.key, "PUB");
  assert.equal(p.count(), 0);
  assert.equal(typeof JSON.parse(await readFile(path.join(d, "push.json"), "utf8")).keys.privateKey, "string");
});
