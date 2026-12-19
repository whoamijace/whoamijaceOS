// Get Up: the owner's private daily app. Listens on this PC only; the phone reaches it through `tailscale serve` (his own network).
import { createServer } from "node:http";
import { readFile, readdir, stat } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { makeStore } from "./lib/store.mjs";
import { makePush } from "./lib/push.mjs";
import { due, dayOf } from "./lib/reminders.mjs";

const APP = path.dirname(fileURLToPath(import.meta.url)), PUBLIC = path.join(APP, "public");
const DATA = process.env.GETUP_DATA || path.join(APP, "..", "data");
const BACKUP = process.env.GETUP_BACKUP ?? "D:/Archives/Backups/get-up";
const PORT = Number(process.env.PORT || 8900);
const log = (...a) => console.log(new Date().toISOString(), ...a);

const store = await makeStore(DATA, { backupDir: BACKUP });
const push = await makePush(DATA);

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".webmanifest": "application/manifest+json", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml" };
const HEAD = { "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "x-frame-options": "DENY",
  "content-security-policy": "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" };
const json = (res, code, v) => { res.writeHead(code, { ...HEAD, "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(v)); };
async function body(req) {
  const parts = []; let n = 0;
  for await (const c of req) { if ((n += c.length) > 8e6) throw Object.assign(new Error("too large"), { status: 413 }); parts.push(c); }
  let v; try { v = JSON.parse(Buffer.concat(parts).toString("utf8")); } catch {}
  if (v && typeof v === "object") return v;
  throw Object.assign(new Error("not JSON"), { status: 400 });
}
async function worker() {
  const files = (await readdir(PUBLIC, { recursive: true, withFileTypes: true })).filter((f) => f.isFile() && f.name !== "sw.js")
    .map((f) => path.relative(PUBLIC, path.join(f.parentPath, f.name)).replaceAll("\\", "/")).sort();
  const src = await readFile(path.join(PUBLIC, "sw.js"), "utf8"), h = createHash("sha256").update(src);
  for (const f of files) h.update(f).update(await readFile(path.join(PUBLIC, f)));
  return src.replace("__VERSION__", h.digest("hex").slice(0, 16)).replace("__FILES__", JSON.stringify(["/", ...files.map((f) => "/" + f)]));
}
const routes = {
  "GET /api/health": async () => ({ ok: true, rev: store.all().rev, reminders: push.count(), backup: { at: lastBackup?.at ?? null, second: lastBackup?.second ?? true } }),
  "GET /api/push/key": async () => ({ key: push.key }),
  "POST /api/sync": async (req) => store.sync(await body(req)),
  // For an iPhone Shortcut: "Hey Siri, note it" sends { text, kind: "idea" | "todo" }.
  "POST /api/capture": async (req) => {
    const { text, kind = "idea" } = await body(req), t = typeof text === "string" ? text.trim().slice(0, 2000) : "";
    if (!t || !["idea", "todo"].includes(kind)) throw Object.assign(new Error("send text, and kind idea or todo"), { status: 400 });
    const made = dayOf(new Date(), push.tz());
    await store.sync({ since: store.all().rev, changes: [{ k: `${kind}:${randomUUID()}`, v: kind === "todo" ? { text: t, made, day: null, done: null } : { text: t, made }, t: Date.now() }] });
    return { ok: true, saved: kind };
  },
  "POST /api/push/subscribe": async (req) => { await push.subscribe(await body(req)); return { ok: true }; },
  "POST /api/push/test": async () => push.notify({ kind: "test", title: "Get Up", body: "Reminders work on this phone." }),
};

const server = createServer(async (req, res) => {
  try {
    // Only this PC's own names and his Tailscale name, so no other website can reach the data through his browser.
    const host = (req.headers.host || "").replace(/:\d+$/, "").toLowerCase();
    if (!(host === "127.0.0.1" || host === "localhost" || host.endsWith(".ts.net"))) return json(res, 403, { error: "not allowed" });
    const url = new URL(req.url, "http://x"), route = routes[`${req.method} ${url.pathname}`];
    if (req.method === "POST" && req.headers["x-getup"] !== "1") return json(res, 403, { error: "not allowed" });
    if (route) return json(res, 200, await route(req));
    if (req.method !== "GET" && req.method !== "HEAD" || url.pathname.startsWith("/api/")) return json(res, 404, { error: "not found" });
    if (url.pathname === "/sw.js") { res.writeHead(200, { ...HEAD, "content-type": TYPES[".js"], "cache-control": "no-cache" }); return res.end(await worker()); }
    const file = path.join(PUBLIC, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname));
    if (!file.startsWith(PUBLIC + path.sep) || !(await stat(file)).isFile()) return json(res, 404, { error: "not found" });
    // Always re-check with the PC; the service worker is what makes it fast and offline.
    res.writeHead(200, { ...HEAD, "content-type": TYPES[path.extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(req.method === "HEAD" ? undefined : await readFile(file));
  } catch (e) {
    const code = e.status || (e.code === "ENOENT" || e instanceof URIError ? 404 : 500);
    if (code === 500) log("error", e.message);
    if (!res.headersSent) json(res, code, { error: code === 500 ? "something went wrong" : e.message }); else res.end();
  }
});

let lastBackup = null, busy = false;
async function tick() {
  if (busy) return; busy = true;
  try {
    const now = new Date(), r = push.count() && due(now, store.get, push.sent, push.tz());
    if (r) {
      const out = await push.notify(r);
      if (out.ok) await push.mark(r.kind, r.day);
      log("reminder", r.kind, JSON.stringify(out));
    }
    if (lastBackup?.hour !== now.getHours()) {
      const b = await store.backup(dayOf(now));
      if (b) lastBackup = { hour: now.getHours(), at: now.getTime(), second: b.second };
      if (b && !b.second) log("the copy on the other drive failed");
    }
  } catch (e) { log("tick failed", e.message); } finally { busy = false; }
}
server.listen(PORT, "127.0.0.1", () => { log("Get Up on", PORT); tick(); setInterval(tick, 30000); });
