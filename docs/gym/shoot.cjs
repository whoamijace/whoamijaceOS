// Takes the mockup pictures. Run from F:/Projects/get-up: node docs/gym/shoot.cjs
const fs = require("fs"), path = require("path"), http = require("http");
const pw = require("F:/Projects/noria/brand/node_modules/playwright"), root = process.cwd();
const type = { ".html": "text/html", ".css": "text/css", ".webp": "image/webp" };
const s = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end(); r.writeHead(200, { "content-type": type[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
s.listen(0, "127.0.0.1", async () => {
  const b = await pw.chromium.launch({ executablePath: "F:/Projects/studio-control/data/cache/playwright/chromium-1248/chrome-win64/chrome.exe" });
  try { await Promise.all([[390, 844], [375, 667]].flatMap(([width, height]) => ["ready", "lift", "rest", "done", "scold", "hurt", "progress"].map(async (v) => {
    const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), p = await c.newPage();
    p.on("pageerror", (e) => console.log(v, e.message));
    await p.goto(`http://127.0.0.1:${s.address().port}/docs/gym/mock.html#${v}`, { waitUntil: "networkidle" });
    const over = await p.evaluate(() => [...document.querySelectorAll(".upper")].map((u) => u.scrollHeight - u.clientHeight)[0]);
    console.log(width, v, "hidden below:", over); await p.screenshot({ path: `docs/gym/shots/${width}-${v}.png` }); await c.close();
  }))); } finally { await b.close(); s.close(); }
});
