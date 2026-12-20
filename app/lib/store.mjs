// Records are { v, t, rev }: value, time it was changed on the device, and the server's running number. The newest change wins.
import { readFile, writeFile, rename, mkdir, copyFile, readdir, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

export const KEY = /^[a-z]+(:[A-Za-z0-9-]{1,64}){0,3}$/;
const bad = (m) => Object.assign(new Error(m), { status: 400 });

// Windows refuses the swap for a moment while antivirus or a backup program has the file open.
export async function swap(tmp, file, move = rename) {
  for (let i = 0; ; i++) {
    try { return await move(tmp, file); }
    catch (e) { if (i >= 8 || !["EPERM", "EBUSY", "EACCES"].includes(e.code)) throw e; await new Promise((ok) => setTimeout(ok, 25 * 2 ** i)); }
  }
}

export async function makeStore(dir, { backupDir, now = Date.now } = {}) {
  const file = path.join(dir, "store.json"), backups = path.join(dir, "backups");
  await mkdir(backups, { recursive: true });
  let db;
  // Only a missing file means "new". A damaged file must stop the app, never start an empty store over real data.
  // A new id at every start, so a restored file, even the same one twice, is always noticed by each phone.
  try { db = { ...JSON.parse(await readFile(file, "utf8")), id: randomUUID() }; }
  catch (e) { if (e.code !== "ENOENT") throw e; db = { id: randomUUID(), rev: 0, items: {} }; }

  async function write(next) {
    const tmp = file + ".tmp";
    await writeFile(tmp, JSON.stringify(next), { flush: true });
    await swap(tmp, file);
  }
  let queue = Promise.resolve();
  const inOrder = (fn) => { const p = queue.then(fn); queue = p.catch(() => {}); return p; };

  function sync({ since = 0, changes = [] }) {
    if (!Array.isArray(changes) || changes.length > 5000 || !Number.isInteger(since)) throw bad("bad sync request");
    for (const c of changes) {
      if (!c || typeof c.k !== "string" || !KEY.test(c.k)) throw bad("bad record name");
      if (!Number.isFinite(c.t)) throw bad("bad record time");
      if (c.v === undefined || JSON.stringify(c.v).length > 20000) throw bad("bad record value");
    }
    return inOrder(async () => {
      const next = { ...db, items: { ...db.items } };
      for (const { k, v, t } of changes) {
        const old = next.items[k];
        // Store no time later than now, so a phone with a wrong clock cannot win forever, but always later than what it replaces.
        if (!old || t > old.t) next.items[k] = { v, t: Math.max(Math.min(t, now()), old ? old.t + 1 : 0), rev: ++next.rev };
      }
      if (next.rev !== db.rev || !db.rev) { await write(next); db = next; }
      // Always answer with what is kept for the records just sent, in case another device had a newer one.
      const from = since > db.rev ? 0 : since, asked = new Set(changes.map((c) => c.k));
      return { id: db.id, rev: db.rev, items: Object.entries(db.items).filter(([name, r]) => r.rev > from || asked.has(name)).map(([k, r]) => ({ k, v: r.v, t: r.t })) };
    });
  }

  // One copy a day, kept 60 days, plus the same copy on another drive.
  const backup = (day) => inOrder(async () => {
    if (!db.rev) return null;
    const name = `${day}.json`, to = path.join(backups, name);
    // A new id in every backup: after a restore, each phone sees a different store and sends and fetches everything again.
    await writeFile(to, JSON.stringify({ ...db, id: randomUUID() }), { flush: true });
    const copies = [name];
    // The private key never goes into a backup: a restored push.json gets fresh keys instead.
    await readFile(path.join(dir, "push.json"), "utf8").then(async (t) => {
      const p = JSON.parse(t);
      if (p.keys) delete p.keys.privateKey;
      await writeFile(path.join(backups, "push.json"), JSON.stringify(p), { flush: true });
      copies.push("push.json");
    }, (e) => { if (e.code !== "ENOENT") throw e; });
    let second = !!backupDir;
    if (backupDir) try { await mkdir(backupDir, { recursive: true }); for (const c of copies) await copyFile(path.join(backups, c), path.join(backupDir, c)); }
      catch { second = false; } // the other drive is missing: say so, but keep the first copy
    const old = (await readdir(backups)).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort().slice(0, -60);
    for (const f of old) await unlink(path.join(backups, f));
    return { second };
  });
  return { sync, backup, get: (k) => db.items[k]?.v, all: () => db };
}
