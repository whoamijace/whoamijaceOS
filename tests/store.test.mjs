import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { makeStore, swap } from "../app/lib/store.mjs";
const dir = () => mkdtemp(path.join(os.tmpdir(), "getup-"));

test("newest change wins, whatever order it arrives in", async () => {
  const s = await makeStore(await dir());
  await s.sync({ changes: [{ k: "line:2026-12-19", v: "new", t: 200 }] });
  await s.sync({ changes: [{ k: "line:2026-12-19", v: "old", t: 100 }] });
  assert.equal(s.get("line:2026-12-19"), "new");
});
test("two devices meet, and each only gets what it has not seen", async () => {
  const s = await makeStore(await dir());
  const a = await s.sync({ changes: [{ k: "todo:a", v: 1, t: 1 }] });
  const b = await s.sync({ since: 0, changes: [{ k: "todo:b", v: 2, t: 2 }] });
  assert.equal(b.items.length, 2);
  assert.deepEqual((await s.sync({ since: a.rev })).items.map((i) => i.k), ["todo:b"]);
});
test("a phone clock in the future cannot lock a record", async () => {
  const s = await makeStore(await dir(), { now: () => 1000 });
  await s.sync({ changes: [{ k: "x", v: "future", t: 9e12 }] });
  assert.equal(s.all().items.x.t, 1000);
});
test("survives a restart, and a backup restores", async () => {
  const d = await dir(), b = await dir();
  const s = await makeStore(d, { backupDir: b });
  await Promise.all(Array.from({ length: 50 }, (_, i) => s.sync({ changes: [{ k: `todo:${i}`, v: i, t: i + 1 }] })));
  assert.equal(Object.keys((await makeStore(d)).all().items).length, 50);
  await s.backup("2026-12-19");
  const d2 = await dir();
  await writeFile(path.join(d2, "store.json"), await readFile(path.join(b, "2026-12-19.json")));
  const back = (await makeStore(d2)).all();
  assert.deepEqual(back.items, s.all().items);
  assert.notEqual(back.id, s.all().id); // so every phone notices the restore
});
test("a damaged file stops the app instead of starting empty", async () => {
  const d = await dir();
  await writeFile(path.join(d, "store.json"), "{broken");
  await assert.rejects(makeStore(d));
});
test("a phone ahead of a restored store gets everything again", async () => {
  const s = await makeStore(await dir());
  await s.sync({ changes: [{ k: "a", v: 1, t: 1 }] });
  assert.equal((await s.sync({ since: 99 })).items.length, 1);
});
test("rejects bad records", async () => {
  const s = await makeStore(await dir());
  for (const c of [{ k: "__proto__", v: 1, t: 1 }, { k: "a", t: 1 }, { k: "a", v: 1 }, { k: "a", v: "x".repeat(30000), t: 1 }, null])
    assert.throws(() => s.sync({ changes: [c] }));
});
test("a briefly locked file is retried; a real error is not hidden", async () => {
  let n = 0; const busy = async () => { if (++n < 3) throw Object.assign(new Error(), { code: "EPERM" }); };
  await swap("a", "b", busy); assert.equal(n, 3);
  await assert.rejects(swap("a", "b", async () => { throw Object.assign(new Error(), { code: "ENOSPC" }); }));
});
test("the PC clock stepping back does not refuse the next edit", async () => {
  let t = 100000; const s = await makeStore(await dir(), { now: () => t });
  await s.sync({ changes: [{ k: "x", v: "one", t: 100000 }] }); t = 70000;
  await s.sync({ changes: [{ k: "x", v: "two", t: 105000 }] });
  assert.equal(s.get("x"), "two");
});
test("a missing second drive is reported, and the first backup still happens", async () => {
  const d = await dir(), blocked = path.join(d, "a-file"); await writeFile(blocked, "");
  const s = await makeStore(d, { backupDir: path.join(blocked, "x") });
  await s.sync({ changes: [{ k: "x", v: 1, t: 1 }] });
  assert.equal((await s.backup("2026-12-19")).second, false);
  assert.equal(JSON.parse(await readFile(path.join(d, "backups", "2026-12-19.json"), "utf8")).items.x.v, 1);
});
test("every start has a new id, so restoring the same file twice is noticed", async () => {
  const d = await dir(), s = await makeStore(d); await s.sync({ changes: [{ k: "x", v: 1, t: 1 }] });
  const one = (await makeStore(d)).all().id, two = (await makeStore(d)).all().id; assert.notEqual(one, two);
});
test("a backup never carries the push private key", async () => {
  const d = await dir(), b = await dir();
  await writeFile(path.join(d, "push.json"), JSON.stringify({ keys: { publicKey: "PUB", privateKey: "PRIV" }, subs: [], sent: {} }));
  const s = await makeStore(d, { backupDir: b });
  await s.sync({ changes: [{ k: "x", v: 1, t: 1 }] }); // backup() skips an empty store
  await s.backup("2026-12-19");
  for (const f of [path.join(d, "backups", "push.json"), path.join(b, "push.json")]) {
    const t = await readFile(f, "utf8");
    assert.ok(!t.includes("PRIV"));
    assert.equal(JSON.parse(t).keys.publicKey, "PUB");
  }
  assert.ok((await readFile(path.join(d, "push.json"), "utf8")).includes("PRIV")); // live file untouched
});
