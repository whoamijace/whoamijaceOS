// The server fills in the file list and a version made from their contents, so any change reaches the phone by itself.
const VERSION = "__VERSION__", FILES = __FILES__;
self.addEventListener("install", (e) => e.waitUntil((async () => {
  const c = await caches.open(VERSION);
  await c.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))); // all or nothing
  await self.skipWaiting();
})()));
self.addEventListener("activate", (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request.mode === "navigate" ? "/" : u.pathname)).then((r) => r || fetch(e.request)));
});
self.addEventListener("push", (e) => {
  let m = {}; try { m = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(m.title || "Get Up", { body: m.body || "", tag: m.kind || "getup", icon: "/icon-192.png" }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((w) => (w[0] ? w[0].focus() : self.clients.openWindow("/"))));
});
