// The phone's own full copy. Every change is saved here first, then sent to the PC when it can be reached. Newest change wins.
const KEY = "getup.v1";
export function createDb({ storage = localStorage, send, now = Date.now } = {}) {
  send ??= async (b) => {
    const r = await fetch("/api/sync", { method: "POST", headers: { "x-getup": "1", "content-type": "application/json" }, body: JSON.stringify(b), signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error("sync " + r.status);
    return r.json();
  };
  const fresh = () => ({ id: null, since: 0, items: {}, dirty: {} });
  const read = () => {
    const raw = storage.getItem(KEY);
    if (!raw) return fresh();
    try { const d = JSON.parse(raw); if (!d.items || !d.dirty) throw 0; return d; }
    catch { storage.setItem(KEY + ".damaged", raw); return fresh(); } // keep it, then refill from the PC
  };
  let raw = storage.getItem(KEY), d = read(), running = null, again = false, lastOk = 0;
  const subs = new Set(), tell = (keys) => subs.forEach((f) => f(keys));
  const save = () => { const s = JSON.stringify(d); storage.setItem(KEY, s); raw = s; };
  // Another open tab may have saved since: start from its copy. Missing or damaged storage never replaces what is in memory.
  const catchUp = () => {
    const s = storage.getItem(KEY); if (!s || s === raw) return;
    try { const x = JSON.parse(s); if (x.items && x.dirty) { d = x; raw = s; } } catch {}
  };

  function set(k, v) {
    catchUp();
    const before = d.items[k], wasDirty = d.dirty[k];
    d.items[k] = { v, t: Math.max(now(), (before?.t || 0) + 1) }; d.dirty[k] = 1;
    try { save(); } catch (e) { // storage full: do not pretend it was saved
      if (before) d.items[k] = before; else delete d.items[k];
      if (!wasDirty) delete d.dirty[k];
      throw e;
    }
    tell([k]); sync();
  }
  async function round() {
    catchUp();
    const { id, since } = d, sent = Object.keys(d.dirty).slice(0, 2000).map((k) => ({ k, v: d.items[k].v, t: d.items[k].t }));
    const r = await send({ since, changes: sent }), changed = [];
    catchUp();
    if (d.since !== since || d.id !== id) return true; // another tab synced meanwhile: this answer is old, ask again
    const restored = id && (r.id !== id || r.rev < since); // the PC lost or rolled back its copy: give it everything we have
    for (const c of sent) if (d.items[c.k]?.t === c.t) delete d.dirty[c.k];
    for (const { k, v, t } of r.items) {
      const mine = d.items[k];
      if (mine && (d.dirty[k] || (restored && mine.t >= t))) continue; // once sent, the PC's answer counts, even if this phone's clock ran ahead
      d.items[k] = { v, t }; if (!mine || JSON.stringify(mine.v) !== JSON.stringify(v)) changed.push(k);
    }
    if (restored) for (const k of Object.keys(d.items)) d.dirty[k] = 1;
    d.id = r.id; d.since = restored ? 0 : r.rev; save(); lastOk = now();
    if (changed.length) tell(changed);
    return restored || Object.keys(d.dirty).length > 0;
  }
  function sync() {
    if (running) { again = true; return running; }
    running = (async () => {
      try { do { again = false; if (await round()) again = true; } while (again); return true; }
      catch { return false; } // no signal or PC off: stays marked as unsent and is tried again later
      finally { running = null; }
    })();
    return running;
  }
  return {
    get: (k) => d.items[k]?.v, set, sync,
    keys: (prefix) => Object.keys(d.items).filter((k) => k.startsWith(prefix)),
    onChange: (f) => { subs.add(f); return () => subs.delete(f); },
    status: () => ({ unsent: Object.keys(d.dirty).length, lastOk }),
    reload: () => { raw = storage.getItem(KEY); d = read(); tell([]); },
  };
}
