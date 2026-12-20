import * as webpush from "web-push";
import { readFile, writeFile } from "node:fs/promises";
import { swap } from "./store.mjs";
import path from "node:path";

const HOSTS = /^(web\.push\.apple\.com|[\w-]+\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[\w.-]+\.notify\.windows\.com)$/;

export async function makePush(dir, send = webpush.sendNotification) {
  const file = path.join(dir, "push.json");
  let s, existed = true;
  try { s = JSON.parse(await readFile(file, "utf8")); }
  catch (e) { if (e.code !== "ENOENT") throw e; existed = false; s = { keys: webpush.generateVAPIDKeys(), subs: [], sent: {} }; }
  // Old phone subscriptions are tied to the old key and are useless without it.
  if (!s.keys?.privateKey) s = { keys: webpush.generateVAPIDKeys(), subs: [], sent: s.sent ?? {} };
  let q = Promise.resolve();
  const save = () => (q = q.catch(() => {}).then(async () => { await writeFile(file + ".tmp", JSON.stringify(s), { flush: true }); await swap(file + ".tmp", file); }));
  await save().catch((e) => { if (!existed) throw e; console.error("reminders file cannot be written", e.code); }); // the app itself must still start
  const bad = (m) => Object.assign(new Error(m), { status: 400 });

  return {
    key: s.keys.publicKey, sent: s.sent, count: () => s.subs.length, tz: () => s.subs.at(-1)?.tz,
    async subscribe(b) {
      const sub = b.subscription || b, tz = b.tz;
      if (tz !== undefined) try { if (typeof tz !== "string") throw 0; new Intl.DateTimeFormat("en", { timeZone: tz }); } catch { throw bad("bad time zone"); }
      let host; try { const u = new URL(sub.endpoint); host = u.protocol === "https:" && u.hostname; } catch {}
      if (!host || !HOSTS.test(host) || typeof sub.keys?.p256dh !== "string" || typeof sub.keys?.auth !== "string") throw bad("bad reminder address");
      s.subs = [...s.subs.filter((x) => x.endpoint !== sub.endpoint), { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth }, tz }].slice(-10);
      await save();
    },
    async mark(kind, day) { s.sent[kind] = day; await save(); },
    async notify(msg) {
      let ok = 0; const errors = [];
      await Promise.all(s.subs.map(async (sub) => {
        try {
          await send(sub, JSON.stringify(msg), { TTL: 5400, urgency: "high", timeout: 15000, vapidDetails: { subject: "mailto:admin@example.com", ...s.keys } });
          ok++;
        } catch (e) {
          if (e.statusCode === 404 || e.statusCode === 410) s.subs = s.subs.filter((x) => x !== sub); // the phone turned it off
          else errors.push(e.statusCode || e.message);
        }
      }));
      await save().catch((e) => errors.push("not saved: " + e.code)); // it was sent, so the caller must still mark it
      return { ok, errors };
    },
  };
}
