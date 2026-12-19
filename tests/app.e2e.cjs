// The whole app, by real touch, in a phone-sized browser with a clock we control. Run: node tests/app.e2e.cjs [part of a test name]
// Uses its own temporary data folders and port; the real ones are never touched.
const fs = require("fs"), os = require("os"), path = require("path"), net = require("net"), assert = require("assert/strict"), { spawn } = require("child_process");
const { chromium } = require("F:/Projects/noria/brand/node_modules/playwright");
const ROOT = path.join(__dirname, ".."), SHOTS = path.join(__dirname, "shots"), only = process.argv[2];
const find = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { const r = find(p); if (r) return r; } else if (/^(chrome|chrome-headless-shell|headless_shell)\.exe$/.test(e.name)) return p; } };
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "getup-e2e-"));
const freePort = () => new Promise((ok) => { const s = net.createServer().listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => ok(port)); }); });

// `appDir` lets one test change a file without touching the real app.
async function pc(appDir = path.join(ROOT, "app"), port) {
  port ??= await freePort(); const data = tmp(), backup = tmp(), url = `http://127.0.0.1:${port}`; let child;
  const up = async () => {
    child = spawn(process.execPath, [path.join(appDir, "server.mjs")], { env: { ...process.env, PORT: port, GETUP_DATA: data, GETUP_BACKUP: backup }, stdio: ["ignore", "ignore", "inherit"] });
    for (let i = 0; ; i++) { try { if ((await fetch(url + "/api/health")).ok) return; } catch {} if (i > 200) throw new Error("server did not start"); await new Promise((r) => setTimeout(r, 50)); }
  };
  const down = () => new Promise((ok) => { child.once("exit", ok); child.kill(); });
  const post = async (p, b) => (await fetch(url + p, { method: "POST", headers: { "x-getup": "1" }, body: JSON.stringify(b) })).json();
  await up();
  return { url, up, down, post, all: async () => Object.fromEntries((await post("/api/sync", { since: 0, changes: [] })).items.map((i) => [i.k, i.v])), seed: (o) => post("/api/sync", { since: 0, changes: Object.entries(o).map(([k, v]) => ({ k, v, t: 1 })) }) };
}
const BASE = { first: "2026-03-01", settings: { morning: null, evening: null, body: ["Physio", "Exercise I'm cleared for", "Rest"], mind: ["Sit quietly", "Read one page"] },
  "project:1": { name: "First video", now: true }, "project:2": { name: "Mental Gym", now: false, next: "Write the first exercise" },
  "habit:1": { after: "finish here", do: "charge my phone outside the bedroom", when: "night", order: 1, state: "now" }, "habit:2": { after: "get out of bed", do: "drink a glass of water", when: "morning", order: 2, state: "later" } };
const did = (day, ...a) => Object.fromEntries(a.map((k) => [`done:${day}:${k}`, true]));
const WEEK = { ...BASE, ...did("2026-05-29", "body", "mind", "todo", "focus"), ...did("2026-05-30", "body", "mind"), "rest:2026-05-31": true, ...did("2026-06-01", "body", "mind", "todo"), ...did("2026-06-02", "focus"), ...did("2026-06-04", "body", "mind", "todo", "focus"), ...did("2026-06-05", "focus", "body", "todo"),
  "made:2026-06-05": "Wrote the opening", "line:2026-06-05": "Start the outline before you open anything else." };

let browser; const problems = [];
async function phone(server, { time = "2026-06-06T07:10", size = [390, 844], ...more } = {}) {
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, timezoneId: "America/New_York", ...more }), p = await ctx.newPage();
  p.on("pageerror", (e) => problems.push("page error: " + e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|ERR_(CONNECTION|INTERNET)/.test(m.text())) problems.push("console: " + m.text()); });
  await ctx.addInitScript(() => { // counts pictures unpacked at once
    window.live = 0; window.most = 0; const make = window.createImageBitmap, close = ImageBitmap.prototype.close;
    window.createImageBitmap = async (...a) => { const b = await make(...a); window.most = Math.max(window.most, ++window.live); return b; };
    ImageBitmap.prototype.close = function () { window.live--; return close.call(this); };
  });
  const P = { ctx, p, cdp: await ctx.newCDPSession(p),
    clock: (t) => p.clock.setFixedTime(new Date(new Date(`${t}:00-0${/^2026-(0[4-9]|10)/.test(t) ? 4 : 5}:00`))),
    open: async () => { await p.goto(server.url); await p.waitForSelector("h1", { state: "attached" }); },
    b: (name) => p.getByRole("button", { name, exact: typeof name === "string" }),
    tap: (name) => P.b(name).first().tap(), more: () => p.locator("[data-key=clock]").tap(), nav: (n) => p.locator(`nav [data-key="nav ${n}"]`).tap(), h1: () => p.locator("h1").innerText(),
    // a real finger: down, wait, up
    finger: async (sel, ms) => { const r = await p.locator(sel).boundingBox(), at = { x: r.x + r.width / 2, y: r.y + r.height / 2 }; await P.cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] }); await p.waitForTimeout(ms); await P.cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); },
    hold: async () => { await P.finger(".hold", 1900); await p.locator("main [data-key=Undo]").waitFor(); },
    settled: () => p.waitForFunction(() => new Promise((ok) => { const c = document.querySelector("#stage"), s = () => c.toDataURL("image/webp", 0.1); let a = s(), n = 0; const t = setInterval(() => { const b = s(); n = a === b ? n + 1 : 0; a = b; if (n > 7) { clearInterval(t); ok(true); } }, 90); }), null, { timeout: 15000 }),
    shot: async (n) => { await P.settled(); await p.screenshot({ path: path.join(SHOTS, `${size[0]}-${n}.png`) }); },
    away: () => P.seen(true), front: () => P.seen(false),
    seen: (hidden) => p.evaluate((h) => { Object.defineProperty(document, "hidden", { value: h, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }, hidden),
    until: (f, arg) => p.waitForFunction(f, arg, { timeout: 8000 }),
    local: (k) => p.evaluate((k) => JSON.parse(localStorage["getup.v1"] || '{"items":{}}').items[k]?.v, k),
    // no control too small, off the side, or hidden under the bar
    sound: async (where) => { const bad = await p.evaluate(() => { const out = [], nav0 = document.querySelector("nav"); if (document.documentElement.scrollWidth > innerWidth) out.push("sideways scroll"); const root = document.querySelector("dialog[open]") || document.body;
      for (const e of root.querySelectorAll("button,input,textarea,a[href],summary")) { if (!e.checkVisibility()) continue; const r = e.getBoundingClientRect(); if (!(e.getAttribute("aria-label") || e.innerText?.trim() || e.labels?.length)) out.push("no name " + e.outerHTML.slice(0, 80)); if (r.width < 43.5 || r.height < 43.5) out.push(`small ${e.innerText || e.className} ${r.width | 0}x${r.height | 0}`); if (r.left < -1 || r.right > innerWidth + 1) out.push("off side " + (e.innerText || e.className)); }
      if (parseFloat(getComputedStyle(document.documentElement).fontSize) < 20 && !nav0.hidden && document.querySelector(".view .act:not(.buttons)") && document.querySelector("#stage.gone")) out.push("the figure is hidden"); const ch = document.querySelector(".linebtn .s")?.getBoundingClientRect(), svg = document.querySelector("#drape").getBoundingClientRect(); if (ch && root === document.body) for (const t of document.querySelectorAll("#drape:not(.off):not(.gone) text")) for (let i = 0; i < t.getNumberOfChars(); i++) { const a = t.getStartPositionOfChar(i), z = t.getEndPositionOfChar(i); if (t.textContent[i] !== " " && z.x + svg.left > ch.left && a.x + svg.left < ch.right && Math.min(a.y, z.y) + svg.top - 0.72 * parseFloat(getComputedStyle(t).fontSize) < ch.bottom - 3 && Math.max(a.y, z.y) + svg.top > ch.top) { out.push("Change touches the letters"); break; } } const act = document.querySelector(".act"), nav = document.querySelector("nav"), up = document.querySelector(".upper"); if (root === document.body && act && !nav.hidden && act.getBoundingClientRect().bottom > nav.getBoundingClientRect().top) out.push("action under the bar"); if (act && up && up.getBoundingClientRect().bottom > act.getBoundingClientRect().top + 1) out.push("words over the action"); for (const t of document.querySelectorAll("#drape:not(.off):not(.gone) text")) if (up && t.getBoundingClientRect().top < up.getBoundingClientRect().bottom - 6) out.push("words on the body run into the words above"); return out; }); if (/\[object /.test(await p.locator("body").innerText())) bad.push("object name shown as text"); assert.deepEqual(bad, [], where); },
  };
  await P.clock(time); return P;
}
const eq = assert.equal, until = async (f, what) => { for (let i = 0; i < 160; i++) { if (await f()) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error("never happened: " + what); };
const tests = [], test = (n, f) => tests.push([n, f]);

for (const size of [[390, 844], [375, 667]]) test(`a first opening, a full day and the next morning at ${size}`, async () => {
  const s = await pc(), x = await phone(s, { size, time: "2026-05-30T07:10" }), { p } = x;
  await x.open(); eq(await x.h1(), "Welcome"); await x.sound("setup"); await x.shot("01-first");
  await x.tap(/^Set up/); await p.getByRole("radio", { name: "Mental Gym" }).tap(); await x.sound("project"); await x.shot("02-setup-project"); await x.tap("Next");
  await p.getByRole("checkbox", { name: "Rest" }).tap(); eq(await p.getByRole("checkbox", { name: "Rest" }).getAttribute("aria-checked"), "false"); await x.shot("03-setup-body"); await x.tap("Next");
  await x.shot("04-setup-mind"); await x.tap("Back"); await x.tap("Next"); await x.tap("Skip");
  await p.locator("input").fill("make coffee"); await x.shot("05-setup-morning"); await x.tap("Done");
  eq(await x.h1(), "Welcome"); eq((await p.locator(".wk .s").innerText()).replace(/\s+/g, " ").trim(), "S Today"); // no invented days
  await x.sound("first morning"); await x.shot("06-first-morning");
  assert.deepEqual((await x.local("settings")).body, ["Physio", "Exercise I'm cleared for"]); eq((await x.local("habit:3")).after, "make coffee");

  // the task can be changed on the morning screen, through the words on the body
  await p.locator(".linebtn").tap(); await x.sound("task sheet"); await p.locator("#sheet input").fill("Name three ideas"); await x.shot("07-change-task"); await x.tap("Save");
  assert.match(await p.locator("main .go").innerText(), /Name three ideas, 10 min/);
  await x.tap(/^Start/); eq(await x.h1(), "You started"); await x.shot("08-started"); await x.tap(/^Open focus/);

  // focus: the timer keeps time while the phone is locked
  eq(await p.locator("#time").innerText(), "10:00"); await x.sound("focus"); await x.shot("09-focus");
  await x.tap("Start timer"); await x.away(); await x.clock("2026-05-30T07:14"); await x.front(); eq(await p.locator("#time").innerText(), "6:00");
  await x.clock("2026-05-30T07:22"); await x.until(() => document.querySelector("#time").textContent === "12:00"); await x.shot("10-focus-counting");
  await x.tap("Pause"); await x.clock("2026-05-30T07:40"); await p.waitForTimeout(1100); eq(await p.locator("#time").innerText(), "12:00");
  // letting go early does nothing; a full hold finishes; the same finger does not press Undo
  await x.finger(".hold", 700); eq(await x.local("done:2026-05-30:focus"), undefined); await p.waitForTimeout(800);
  const start = p.locator(".hold"), r = await start.boundingBox(); await x.cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: r.x + 90, y: r.y + 25 }] }); await p.waitForTimeout(900); await p.screenshot({ path: path.join(SHOTS, `${size[0]}-11-holding.png`) });
  await x.cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] }); eq(await x.local("done:2026-05-30:focus"), undefined); await p.waitForTimeout(800);
  await x.hold(); eq(await x.local("done:2026-05-30:focus"), true); eq((await x.local("focus:2026-05-30")).min, 12);
  await p.locator("main [data-key=Undo]").tap(); eq(await x.local("done:2026-05-30:focus"), false); await x.hold(); await x.shot("12-focus-done");

  await x.nav("body"); eq(await x.h1(), "Physio"); await x.tap("Change what counts for body"); await x.sound("body choice"); await x.shot("13-body-choice"); await p.getByRole("radio", { name: "Exercise I'm cleared for" }).tap(); eq(await x.h1(), "Exercise I'm cleared for"); await x.sound("body"); await x.shot("14-body"); await x.hold();
  await x.nav("mind"); await x.sound("mind"); await x.shot("15-mind");
  // without holding: a quick double tap does nothing, two separate taps finish
  await p.locator(".hold").tap(); await p.waitForTimeout(60); await p.locator(".hold").tap(); eq(await x.local("done:2026-05-30:mind"), undefined); await p.waitForTimeout(600); await p.locator(".hold").tap(); await p.locator("main [data-key=Undo]").waitFor(); eq(await x.local("done:2026-05-30:mind"), true);

  await x.nav("todo"); await x.sound("no to-dos"); await x.shot("16-todos-empty");
  for (const t of ["Call the bank", "Book the dentist", "Take the bins out"]) { await x.tap(/^Add( one to-do)?$/); await p.locator("#sheet textarea").fill(t); await p.locator("#sheet .go").tap(); }
  eq(await x.b("Add").count(), 0); await x.shot("17-todos"); await x.finger(".hold", 1900); eq(await x.local("done:2026-05-30:todo"), undefined); // still to tick
  for (const t of ["Call the bank", "Book the dentist"]) await p.getByRole("checkbox", { name: t }).tap();
  await x.tap("All to-dos"); await x.sound("all to-dos"); await x.tap("Add a to-do"); await p.locator("#sheet textarea").fill("Buy bread"); await p.locator("#sheet .go").tap();
  await x.tap("Buy bread"); await x.tap("Move to today"); assert.match(await p.locator("#sheet .err").innerText(), /Three is enough/); await x.tap("Close");
  await x.tap("Take the bins out"); await x.sound("to-do sheet"); await x.shot("18-todo-edit"); await x.tap("Move to later"); await x.tap("Buy bread"); await p.locator("#sheet textarea").fill("Buy good bread"); await x.tap("Move to today");
  await x.tap("Take the bins out"); await x.tap("Remove"); await p.locator("#toast").getByText("Undo").tap(); await x.tap("Take the bins out"); await x.shot("19-all-todos"); await x.tap("Remove");
  await x.nav("todo"); await p.getByRole("checkbox", { name: "Buy good bread" }).tap(); await x.hold();
  await x.tap("Today"); eq(await x.h1(), "All done"); await x.sound("all done"); await x.shot("20-all-done");

  // the evening shows by itself at 6 pm, one question at a time, and can be left and resumed
  await x.clock("2026-05-30T17:59"); await p.waitForTimeout(1100); eq(await x.h1(), "All done"); await x.clock("2026-05-30T18:00"); await x.until(() => document.querySelector("h1").innerText === "All four done");
  eq(await p.getByText("12 min").count(), 1); await x.sound("evening"); await x.shot("21-evening"); await x.tap(/^Close the day/);
  eq(await x.h1(), "What did you make or move forward?"); await x.sound("made"); await p.locator("main input").fill("Three titles, on paper"); await x.shot("22-made");
  await p.reload(); await p.waitForSelector("main input"); eq(await p.locator("main input").inputValue(), "Three titles, on paper"); await x.tap("Next");
  eq(await x.h1(), "How did today feel?"); await x.shot("23-felt"); await x.nav("body"); await x.tap("Today"); eq(await x.h1(), "How did today feel?"); await x.tap("Skip");
  await p.locator("main input").fill("Open the notes and pick one title"); await x.shot("24-first-tomorrow"); await x.tap("Next");
  eq(await x.h1(), "Tonight's habit"); await p.getByRole("checkbox").tap(); await x.sound("habit"); await x.shot("25-habit"); await x.tap("Lie down");
  eq(await x.h1(), "Phone goes on its charger now."); await x.b("Change the line").waitFor(); await x.sound("lying down"); await x.shot("26-lying-down");
  await x.tap("Talk to someone"); eq(await p.locator('a[href="tel:988"]').count(), 1); await x.sound("talk"); await x.shot("27-talk"); await x.tap("Close");
  eq(await x.local("felt:2026-05-30"), undefined); eq(await x.local("did:2026-05-30:1"), true);

  // left open overnight, then the next morning
  await x.away(); await x.clock("2026-05-31T03:59"); await x.front(); eq(await x.h1(), "Phone goes on its charger now."); await x.away(); await x.clock("2026-05-31T07:10"); await x.front();
  eq(await x.h1(), "All four yesterday"); await x.until(() => document.querySelector("#drape").textContent.replace(/\s/g, "") === "Openthenotesandpickonetitle"); assert.match(await p.locator("main .go").innerText(), /Open the notes and pick one title/); await x.shot("28-next-morning");
  const most = await p.evaluate(() => window.most); assert.ok(most <= 6, `${most} pictures unpacked at once`); console.log("   most pictures unpacked at once:", most);
  await until(async () => (await s.all())["done:2026-05-30:todo"], "everything reached the PC"); await s.down(); await x.ctx.close();
});

for (const size of [[390, 844], [375, 667]]) test(`year, look back, ideas, projects, habits and settings at ${size}`, async () => {
  const s = await pc(); await s.seed({ ...WEEK, "idea:a": { text: "Older idea", made: "2026-06-01" }, "idea:b": { text: "Newer idea about a small studio that records talks", made: "2026-06-03" }, "idea:c": { text: "Newest", made: "2026-06-04" }, "idea:d": { text: "Last", made: "2026-06-05" } });
  const x = await phone(s, { size }), { p } = x; await x.open(); // a new phone finds his days on the PC, with no setup
  eq(await x.h1(), "Three of four yesterday"); eq((await p.locator(".wk .s").innerText()).replace(/\s+/g, " ").trim(), "S Rest M 3/4 T 1/4 W – T 4/4 F 3/4 S Today"); await x.sound("morning"); await x.shot("30-morning");
  await x.nav("year"); eq(await x.h1(), "Up on 4 days in June"); await x.sound("year"); await x.shot("31-year");
  const about = () => p.locator(".about").innerText(), c = await p.locator("#frieze").boundingBox(), dayAt = (month, n) => p.touchscreen.tap(c.x + 34 + ((c.width - 34) / 31) * (n - 0.5), c.y + month * 39 - 18);
  if (size[1] > 700) { await dayAt(6, 3); assert.match(await about(), /Wed 3 June\. Nothing finished\. Back on Thu 4 June\./); await dayAt(6, 5); assert.match(await about(), /Made: Wrote the opening/); }
  else { await x.tap("Previous day"); assert.match(await about(), /Made: Wrote the opening/); }
  await p.locator(".about").tap(); assert.match(await p.locator("#sheet").innerText(), /Wrote the opening[\s\S]*First for the next day/); await x.sound("day sheet"); await x.shot("32-day"); await x.tap("Close");
  await x.tap("Focus"); eq(await x.h1(), "Focus on 3 days in June"); await x.shot("33-year-focus");
  await x.tap("Who I'm becoming"); await p.locator("[name=who]").fill("Someone who finishes"); await x.sound("me"); await x.shot("34-me"); await x.tap("Save"); await x.tap("Who I'm becoming"); eq(await p.locator("[name=who]").inputValue(), "Someone who finishes"); await x.tap("Year");
  await x.tap("Look back"); assert.match(await p.locator("main").innerText(), /Sort 4 ideas/); await x.nav("body"); await x.tap("Today");

  // Sunday evening: offered quietly; ideas one at a time, oldest first
  await x.clock("2026-06-07T18:30"); await x.until(() => document.querySelector("h1").innerText === "Nothing marked yet"); await x.shot("35-sunday-evening"); await x.tap("Look back at the week");
  assert.match(await p.locator("main").innerText(), /Friday: Wrote the opening[\s\S]*3 days[\s\S]*Thursday/); await x.sound("look back"); await x.shot("36-look-back");
  await x.tap(/^Sort 4 ideas/); eq(await x.h1(), "Older idea"); await x.sound("sort"); await x.shot("37-sort"); await x.tap("To-do");
  eq(await p.locator("#sheet h2").innerText(), "What would you actually do first?"); await x.shot("38-idea-to-todo"); await x.tap("Save to-do"); // unchanged is fine
  assert.match(await x.h1(), /^Newer idea/); await x.tap("Project"); eq((await p.locator("#sheet input").inputValue()).length, 40); await p.locator("#sheet input").fill("Talk studio"); await x.tap("Add project");
  eq(await x.h1(), "Newest"); await x.tap("Keep"); eq(await x.h1(), "Last"); await x.tap("Stop for now"); await p.locator("main textarea").fill("Shrink the video"); await p.locator("main .go").tap();
  eq((await x.local("week:2026-06-07")).text, "Shrink the video"); eq((await x.local("idea:c")).sorted, true); eq((await x.local("idea:a")).gone, true); eq((await x.local("idea:b")).gone, false); eq((await x.local("idea:d")).sorted, undefined);

  // capture: one Save, always an idea, and unfinished typing is kept
  await x.tap("Write down a thought"); await x.sound("capture"); await p.locator("#sheet textarea").fill("A half thou"); await x.shot("39-capture"); await p.reload(); await p.waitForSelector("h1"); await x.tap("Write down a thought");
  eq(await p.locator("#sheet textarea").inputValue(), "A half thou"); await p.locator("#sheet textarea").fill("A whole thought"); eq(await p.locator("#sheet .buttons button").count(), 1); await x.tap("Save"); assert.match(await p.locator("#toast").innerText(), /Saved in Ideas/);
  await x.more(); await x.sound("more"); await x.shot("40-more"); await x.tap(/^Ideas/); await x.sound("ideas"); await x.shot("41-ideas");
  await x.tap(/^A whole thought/); await x.shot("42-idea"); await x.tap("Make it a to-do"); eq(await p.locator("#sheet h2").innerText(), "What would you actually do first?"); await p.locator("#sheet textarea").fill("Ring Sam"); await x.tap("Save to-do"); eq(await p.getByText("A whole thought").count(), 0);
  await x.tap(/^Newest/); await p.locator("#sheet textarea").fill("Newest, better"); await x.tap("Save"); await x.tap(/^Newest, better/); await x.tap("Remove"); eq(await x.b(/^Newest/).count(), 0); await p.locator("#toast").getByText("Undo").tap(); eq(await x.b(/^Newest, better/).count(), 1);
  await x.tap("More"); await x.tap(/^Projects/); await x.sound("projects"); await x.shot("43-projects");
  await x.tap(/^First video/); eq(await x.b("Put away").count(), 0); await x.tap("Close"); // there is always one current project
  await x.tap(/^Mental Gym/); eq(await p.locator("#sheet input").nth(1).inputValue(), "Write the first exercise"); await x.sound("project sheet"); await x.shot("44-project"); await x.tap("Make it current"); await x.shot("45-next-step"); await x.tap("Use it today");
  eq((await x.local("focus:2026-06-07")).task, "Write the first exercise"); eq((await x.local("project:1")).now, false);
  await x.tap(/^First video/); await x.tap("Make it current"); eq(await p.locator("#sheet[open]").count(), 0); await x.tap(/^Talk studio/); await x.tap("Put away"); await p.getByText("Put away (1)").tap(); await x.tap(/^Talk studio/); eq((await x.local("focus:2026-06-07")).task, "Write the first exercise");
  await x.tap("More"); await x.tap("Habits"); await x.sound("habits"); await x.shot("46-habits"); await x.tap("This feels easy now"); await x.shot("47-habit-next"); await x.tap("Start this one"); await x.tap(/^After I get out of bed/); await x.sound("habit sheet"); await x.shot("48-habit-edit"); await p.locator("#sheet input").nth(1).fill("drink cold water"); await x.tap("Save"); eq((await x.local("habit:2")).state, "now"); eq((await x.local("habit:1")).state, "easy");
  await x.tap("More"); await x.tap("Settings"); await x.sound("settings"); await x.shot("49-settings"); await x.tap("Read one page"); await p.locator("#sheet input").fill("Read two pages"); await x.tap("Save"); await x.tap("Add to body"); await p.locator("#sheet input").fill("Stretch"); await p.locator("#sheet .go").tap(); await x.tap("Sit quietly"); await x.tap("Remove");
  assert.deepEqual([(await x.local("settings")).mind, (await x.local("settings")).body.at(-1)], [["Read two pages"], "Stretch"]);
  await x.tap("Sync now"); await p.locator("#toast", { hasText: "Synced" }).waitFor(); await p.locator(".upper").evaluate((e) => e.scrollTo(0, 9999)); await x.shot("50-settings-end");
  await p.evaluate(() => { navigator.canShare = undefined; }); const [file] = await Promise.all([p.waitForEvent("download"), x.tap("Save a copy of everything")]); const copy = JSON.parse(fs.readFileSync(await file.path(), "utf8")); eq(copy["made:2026-06-05"], "Wrote the opening"); eq(copy.me.who, "Someone who finishes");
  // a morning habit shows as one line in the morning; the evening can be opened early and left again
  await x.away(); await x.clock("2026-06-08T09:00"); await x.front(); eq(await x.h1(), "Good to see you back"); await p.getByRole("checkbox", { name: /drink cold water/ }).tap(); await x.sound("morning habit"); await x.shot("51-morning-habit"); eq(await x.local("did:2026-06-08:2"), true);
  await x.more(); await x.tap("Close the day"); eq(await x.h1(), "Nothing marked yet"); await p.getByRole("checkbox", { name: "Mind" }).tap(); eq(await x.h1(), "One of four done"); await p.getByRole("checkbox", { name: "Mind" }).tap(); await x.tap("Today"); eq(await p.locator(".wk").count(), 1);
  await s.down(); await x.ctx.close();
});

test("a missed day, a rest day, coming back, and a new year", async () => {
  const s = await pc(); await s.seed({ ...BASE, first: "2025-12-30", ...did("2025-12-30", "body"), ...did("2025-12-31", "body", "focus") });
  const x = await phone(s, { time: "2026-01-05T08:00" }), { p } = x; await x.open();
  eq(await x.h1(), "Good to see you back"); assert.doesNotMatch(await p.locator("main").innerText(), /miss/i); await x.shot("60-back");
  await x.tap("Rest"); eq(await x.h1(), "Rest day"); await x.shot("61-rest"); await x.tap("End rest day"); await x.tap("Rest"); await x.nav("year"); assert.match(await p.locator(".about").innerText(), /Today\. Rest day\./); await x.shot("62-year-back");
  await x.tap("2025"); eq(await x.h1(), "Up on 2 days in December"); await x.shot("63-last-year"); await x.tap("Next day"); await x.b("2025").waitFor(); assert.match(await p.locator(".about").innerText(), /Thu 1 January\. Nothing finished\. Back on Mon 5 January/);
  for (let i = 0; i < 4; i++) await x.tap("Previous day"); assert.match(await p.locator(".about").innerText(), /Tue 30 December/); // stops at the first day
  await x.away(); await x.clock("2026-01-06T08:00"); await x.front(); eq(await x.h1(), "You rested yesterday");
  await s.down(); await x.ctx.close();
});

test("no signal: opens, saves, then catches up by itself with no new change", async () => {
  const s = await pc(); await s.seed(WEEK); const x = await phone(s), { p } = x; await x.open();
  await p.evaluate(() => navigator.serviceWorker.ready); await x.until(() => navigator.serviceWorker.controller); await s.down();
  await p.reload(); await p.waitForSelector("h1"); eq(await x.h1(), "Three of four yesterday"); await x.tap(/^Start/); await x.nav("body"); await x.hold(); await x.shot("70-no-signal");
  await x.tap("Today"); await x.more(); await x.tap("Settings"); assert.match(await p.locator("main").innerText(), /3 changes are safe on this phone/);
  await s.up(); eq((await s.all())["done:2026-06-06:body"], undefined);
  await p.evaluate(() => { Object.defineProperty(navigator, "onLine", { value: false }); dispatchEvent(new Event("online")); }); // and the phone's own "offline" flag is not believed
  await until(async () => (await s.all())["done:2026-06-06:body"], "the change arrived after `online`");
  await s.down(); await x.nav("mind"); await x.hold(); await p.waitForTimeout(300); await s.up(); await x.away(); await x.front(); await until(async () => (await s.all())["done:2026-06-06:mind"], "the change arrived on coming back");
  await s.post("/api/capture", { text: "Said to Siri", kind: "idea" }); await x.away(); await x.front(); await until(() => x.p.evaluate(() => localStorage["getup.v1"].includes("Said to Siri")), "Siri's idea reached the phone");
  await s.down(); await x.ctx.close();
});

test("no signal, then every minute while open", async () => {
  const s = await pc(); await s.seed(WEEK); const x = await phone(s), { p } = x;
  await p.addInitScript(() => { const real = window.setInterval; window.setInterval = (f, ms, ...a) => real(f, ms === 60000 ? 700 : ms, ...a); }); // one minute, made short
  await x.open(); await s.down(); await x.tap("Rest"); await p.waitForTimeout(300); await s.up(); await until(async () => (await s.all())["rest:2026-06-06"], "the minute timer sent it"); await s.down(); await x.ctx.close();
});

test("no records and no PC: asks to try again instead of starting over", async () => {
  const s = await pc(); await s.seed(WEEK); const x = await phone(s), { p } = x; await p.route("**/api/sync", (r) => r.abort()); await x.open();
  eq(await x.h1(), "Your computer can't be reached yet"); await x.shot("71-unreachable"); await p.unroute("**/api/sync"); await x.tap("Try again"); await x.until(() => document.querySelector("h1").innerText === "Three of four yesterday"); await s.down(); await x.ctx.close();
});

test("a new version reaches an open app, but not while typing or during a focus timer", async () => {
  const dir = path.join(tmp(), "app"); fs.cpSync(path.join(ROOT, "app"), dir, { recursive: true }); fs.symlinkSync(path.join(ROOT, "node_modules"), path.join(dir, "..", "node_modules"), "junction");
  const s = await pc(dir); await s.seed(WEEK); const x = await phone(s), { p } = x; let loads = 0; p.on("load", () => loads++);
  await x.open(); await x.until(() => navigator.serviceWorker.controller); await p.waitForTimeout(1500); eq(loads, 1); // no reload on the first install
  const css = path.join(dir, "public", "styles.css"), color = () => p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--changed").trim()), change = (n) => fs.appendFileSync(css, `\n:root{--changed:v${n}}`);
  const arrived = async () => { const was = await p.evaluate(() => caches.keys().then((k) => k.join())); await x.away(); await x.front(); await until(async () => { const k = await p.evaluate(() => caches.keys()); return k.length === 1 && k[0] !== was; }, "the new version installed"); };
  await x.tap("Write down a thought"); await p.locator("#sheet textarea").fill("Half a thought"); change(1); await arrived(); await p.waitForTimeout(1500); eq(loads, 1); eq(await p.locator("#sheet textarea").inputValue(), "Half a thought");
  await x.tap("Save"); await until(async () => loads === 2 && (await color().catch(() => "")) === "v1", "reloaded once he was done"); await p.waitForSelector("h1"); assert.ok(JSON.stringify(await p.evaluate(() => localStorage["getup.v1"])).includes("Half a thought"));
  await x.nav("focus"); await x.tap("Start timer"); change(2); await arrived(); await p.waitForTimeout(1500); eq(loads, 2); await x.tap("Pause"); await until(async () => loads === 3 && (await color().catch(() => "")) === "v2", "reloaded after the timer"); await p.waitForTimeout(1500); eq(loads, 3);
  await s.down(); await x.ctx.close(); fs.unlinkSync(path.join(dir, "..", "node_modules"));
});

test("typed code stays text, and the longest text fits everywhere", async () => {
  const evil = `<img src=x onerror="window.hacked=1">`, fill = (n) => (evil + " " + "wonderful ".repeat(300)).slice(0, n).trim(), word = (n) => "W".repeat(n);
  for (const [size, make] of [[[390, 844], fill], [[375, 667], word]]) {
    const s = await pc(), t = make; await s.seed({ ...WEEK, "project:1": { name: t(40), now: true, next: t(70) }, settings: { morning: null, evening: null, body: [t(60), t(60) + "b"], mind: [t(60)] }, "habit:1": { after: t(60), do: t(60), when: "night", order: 1, state: "now" }, "habit:2": { after: t(60), do: t(60), when: "morning", order: 2, state: "now" }, "line:2026-06-05": t(70), "made:2026-06-05": t(140), "felt:2026-06-05": t(140),
      "todo:1": { text: t(2000), made: "2026-06-01", day: "2026-06-06", done: null }, "todo:2": { text: t(2000), made: "2026-06-01", day: "2026-06-06", done: null }, "todo:3": { text: t(2000), made: "2026-06-01", day: "2026-06-06", done: null }, "idea:1": { text: t(2000), made: "2026-06-01" }, me: { who: t(600), big: t(600), why: t(600) }, "week:2026-06-07": { text: t(140) } });
    const x = await phone(s, { size }), { p } = x, see = async (n) => { await x.sound(n); await x.shot("80-long-" + n); }; await x.open(); await see("morning");
    for (const k of ["focus", "body", "mind", "todo"]) { await x.nav(k); await see(k); }
    await x.tap("All to-dos"); await see("todos"); await x.nav("year"); await x.tap("Previous day"); await see("year"); await p.locator(".about").tap(); await see("day"); await x.tap("Close"); await x.tap("Who I'm becoming"); await see("me"); await x.tap("Year"); await x.tap("Look back"); await see("week"); await x.tap(/^Sort/); await see("sort"); await x.tap("Stop for now"); await x.tap("Year"); await x.tap("Today");
    for (const v of ["Ideas", "Projects", "Habits", "Settings"]) { await x.more(); await x.tap(new RegExp("^" + v)); await see(v); await x.tap("More"); await x.tap("Today"); }
    for (const a of ["body", "mind", "focus"]) await s.post("/api/sync", { since: 0, changes: [{ k: `done:2026-06-06:${a}`, v: true, t: 2 }] }); await x.away(); await x.front(); await x.nav("focus"); await x.until(() => document.querySelectorAll("nav .done").length === 3); await see("focus-standing"); await x.tap("Today");
    await x.clock("2026-06-06T21:00"); await x.until(() => document.querySelector("h1").innerText === "Three of four done"); await x.tap(/^Close the day/); for (const n of [140, 140, 70]) { const f = p.locator("main input"); await f.fill(t(n) + "more"); await f.evaluate((e) => { e.value = e.value.slice(0, e.maxLength); e.dispatchEvent(new Event("input", { bubbles: true })); }); await see("evening-" + n); await p.locator("main form button").tap(); }
    await see("habit"); await x.tap("Lie down"); await x.b("Change the line").waitFor(); await see("asleep"); eq(await p.evaluate(() => window.hacked), undefined); eq(await p.locator("main img, #drape img, dialog img").count(), 0); await s.down(); await x.ctx.close();
  }
});

test("storage full is said plainly and the words are kept", async () => {
  const s = await pc(); await s.seed(WEEK); const x = await phone(s), { p } = x; await x.open(); await p.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException("full", "QuotaExceededError"); }; });
  await x.tap("Write down a thought"); await p.locator("#sheet textarea").fill("Keep me"); await x.tap("Save"); assert.match(await p.locator("#sheet .err").innerText(), /out of space, so that was not saved/); eq(await p.locator("#sheet textarea").inputValue(), "Keep me"); await x.shot("72-full"); await x.tap("Close");
  await x.tap(/^Start/); eq(await x.h1(), "Three of four yesterday"); await x.nav("body"); await x.finger(".hold", 1900); eq(await p.locator("main [data-key=Undo]").count(), 0); await s.down(); await x.ctx.close();
});

for (const size of [[390, 844], [375, 667]]) test(`200% text at ${size}`, async () => {
  const s = await pc(); await s.seed({ ...WEEK, "todo:1": { text: "Call the bank", made: "2026-06-01", day: "2026-06-06", done: null } }); const x = await phone(s, { size, reducedMotion: "reduce" }), { p } = x;
  await p.addInitScript(() => addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = "200%"; })); await x.open();
  const see = async (n) => { await x.sound(n); await x.shot("90-big-" + n); const cut = await p.evaluate(() => [...document.querySelectorAll("main h1:not(.sr), main p:not(.sr), main button")].filter((e) => e.checkVisibility() && e.scrollWidth > e.clientWidth + 2 && !e.matches(".go, .wk")).map((e) => e.innerText)); assert.deepEqual(cut, [], n); };
  await see("morning"); await x.tap(/^Start/); await see("started"); for (const k of ["focus", "body", "mind", "todo"]) { await x.nav(k); await see(k); } await x.nav("year"); await see("year"); await x.tap("Today"); await x.more(); await see("more"); await x.tap("Settings"); await see("settings"); await x.tap("More"); await x.tap("Close the day"); await see("evening"); await x.tap(/^Close the day/); await see("made"); await p.locator("main form button").tap(); await p.locator("main form button").tap(); await p.locator("main form button").tap(); await see("habit"); await x.tap("Lie down"); await see("asleep"); await s.down(); await x.ctx.close();
});

test("Reduce Motion shows the finished posture, and follows a change of setting", async () => {
  const s = await pc(); await s.seed(WEEK); const x = await phone(s, { reducedMotion: "reduce" }), { p } = x; await x.open(); await x.settled(); const pic = () => p.evaluate(() => document.querySelector("#stage").toDataURL("image/webp", 0.1)); const before = await pic();
  await x.tap(/^Start/); await until(async () => (await pic()) !== before, "sitting"); const seated = await pic(); await p.waitForTimeout(500); assert.ok((await pic()) === seated, "moved"); // one change, no movement
  await p.emulateMedia({ reducedMotion: "no-preference" }); await x.nav("body"); await x.hold(); await p.emulateMedia({ reducedMotion: "reduce" }); await p.waitForTimeout(300); const a = await pic(); await p.waitForTimeout(500); assert.ok((await pic()) === a, "still moving"); await s.down(); await x.ctx.close();
});

test("keyboard only", async () => {
  const s = await pc(); await s.seed(WEEK); const x = await phone(s), { p } = x; await x.open();
  const to = async (name) => { for (let i = 0; i < 40; i++) { await p.keyboard.press("Tab"); if (await p.evaluate((n) => new RegExp(n).test(document.activeElement.getAttribute("aria-label") || document.activeElement.innerText || ""), name)) return eq(await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== "none"), true, "focus is visible"); } throw new Error("cannot reach " + name); };
  await to("^Start"); await p.keyboard.press("Enter"); eq(await x.h1(), "You started"); await to("^Body"); await p.keyboard.press("Enter"); eq(await x.h1(), "Physio"); await to("Hold to finish"); await p.keyboard.down("Enter"); await p.locator("main [data-key=Undo]").waitFor(); await p.keyboard.up("Enter"); await p.waitForTimeout(200); eq(await x.local("done:2026-06-06:body"), true); eq(await p.evaluate(() => document.activeElement.innerText), "Undo");
  await to("Write down a thought"); await p.keyboard.press("Enter"); await p.keyboard.type("From the keys"); await to("^Save"); await p.keyboard.press("Enter"); eq(await p.locator("dialog[open]").count(), 0); await to("Write down a thought"); await p.keyboard.press("Space"); await p.keyboard.press("Escape"); eq(await p.locator("dialog[open]").count(), 0);
  await to("^Year"); await p.keyboard.press("Enter"); await to("Previous day"); await p.keyboard.press("Enter"); assert.match(await p.locator(".about").innerText(), /Fri 5 June/); await p.keyboard.press("Enter"); assert.match(await p.locator(".about").innerText(), /Thu 4 June/); await s.down(); await x.ctx.close();
});

test("the phone keyboard never covers the field", async () => {
  const s = await pc(); await s.seed(WEEK); const x = await phone(s, { time: "2026-06-06T21:00" }), { p } = x; await x.open(); await x.tap(/^Close the day/);
  const keys = (h) => p.evaluate((h) => { Object.defineProperty(visualViewport, "height", { value: innerHeight - h, configurable: true }); visualViewport.dispatchEvent(new Event("resize")); }, h), low = (q) => p.locator(q).evaluate((e) => e.getBoundingClientRect().bottom);
  await p.locator("main input").tap(); await keys(336); assert.ok((await low(".compose")) <= 844 - 336, "answer"); await x.shot("73-keyboard"); await keys(0); await x.tap("Write down a thought"); await keys(336); assert.ok((await low("#sheet .go")) <= 844 - 336, "capture"); await x.shot("74-keyboard-capture"); await s.down(); await x.ctx.close();
});

// ---------- nothing he typed may be lost, or come back twice ----------
test("saved thoughts and to-dos do not come back", async () => {
  const s = await pc(); await s.seed(WEEK); const x = await phone(s), { p } = x; await x.open(); await x.nav("todo");
  for (const [open, save] of [["Write down a thought", "Save"], [/^Add/, "Add"]]) {
    await x.tap(open); await p.keyboard.type("Typed by hand"); await p.locator("#sheet .go").tap(); await p.locator("dialog[open]").waitFor({ state: "detached" });
    await x.tap(open === "Write down a thought" ? open : /^Add$/); eq(await p.locator("#sheet textarea").inputValue(), "", save); await x.tap("Close");
  }
  await s.down(); await x.ctx.close();
});

test("evening answers left unsent are kept for their own day", async () => {
  const s = await pc(); await s.seed({ ...WEEK, "felt:2026-06-06": "Already saved" }); const x = await phone(s, { time: "2026-06-06T21:00" }), { p } = x; await x.open(); await x.tap(/^Close the day/);
  await p.locator("main input").tap(); await p.keyboard.type("Half an answer"); await x.away(); await x.clock("2026-06-07T07:00"); await x.front();
  await until(async () => (await x.local("made:2026-06-06")) === "Half an answer", "the answer was saved to its own day"); eq(await x.local("made:2026-06-07"), undefined);
  // the app closed instead of left open, on the last question; and an answer that was already saved stays
  await x.clock("2026-06-07T21:00"); await x.until(() => document.querySelector("main .go")?.innerText.startsWith("Close the day")); await x.tap(/^Close the day/); await x.tap("Skip"); await x.tap("Skip");
  await p.locator("main input").tap(); await p.keyboard.type("Call Sam"); await p.evaluate(() => localStorage.setItem("getup.draft.felt.2026-06-06", "Already saved, and more")); await x.clock("2026-06-08T07:00"); await p.reload(); await p.waitForSelector("h1");
  await until(async () => (await x.local("line:2026-06-07")) === "Call Sam", "the line was saved after a restart"); await x.until(() => document.querySelector("#drape").textContent.includes("Call Sam")); eq(await x.local("felt:2026-06-06"), "Already saved, and more");
  await s.down(); await x.ctx.close();
});

test("the look back and who I'm becoming keep unsaved typing", async () => {
  const s = await pc(); await s.seed(WEEK); const x = await phone(s), { p } = x; await x.open();
  const there = async (page) => { await x.nav("year"); await x.tap(page); };
  await there("Who I'm becoming"); await p.locator("[name=big]").tap(); await p.keyboard.type("One film"); await x.nav("body"); await there("Who I'm becoming"); eq(await p.locator("[name=big]").inputValue(), "One film");
  await p.reload(); await p.waitForSelector("h1"); await there("Who I'm becoming"); eq(await p.locator("[name=big]").inputValue(), "One film"); await x.tap("Save"); eq((await x.local("me")).big, "One film"); eq(await p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("draft.me")).length), 0);
  await there("Look back"); await p.locator("main textarea").tap(); await p.keyboard.type("Drop one thing"); await p.reload(); await p.waitForSelector("h1"); await there("Look back"); eq(await p.locator("main textarea").inputValue(), "Drop one thing");
  await x.away(); await x.clock("2026-06-10T08:00"); await x.front(); await until(async () => (await x.local("week:2026-05-31"))?.text === "Drop one thing", "saved to its own week");
  await s.down(); await x.ctx.close();
});

test("a first day in the future does not empty the year", async () => {
  const s = await pc(); await s.seed({ ...WEEK, first: "2030-01-01" }); const x = await phone(s), { p } = x; await x.open(); eq(await x.h1(), "Three of four yesterday");
  await x.nav("year"); eq(await x.h1(), "Up on 4 days in June"); await x.tap("Previous day"); assert.match(await p.locator(".about").innerText(), /Fri 5 June/); await s.down(); await x.ctx.close();
});

test("reminders are On only when this phone is registered, and register again", async () => {
  const s = await pc(); await s.seed({ ...WEEK, settings: { ...BASE.settings, morning: "07:30" } }); const x = await phone(s), { p } = x; const posts = []; let key = "AQID", answer = 200;
  await p.route("**/api/push/key", (r) => r.fulfill({ json: { key } })); await p.route("**/api/push/subscribe", (r) => { posts.push(r.request().postDataJSON()); return r.fulfill({ status: answer, json: { ok: true } }); });
  await p.addInitScript(() => { // a pretend push service that remembers its subscription, like the phone does
    const get = () => JSON.parse(localStorage.fakeSub || "null"), wrap = (o) => o && { endpoint: o.endpoint, options: { applicationServerKey: new Uint8Array(o.key).buffer }, toJSON: () => ({ endpoint: o.endpoint, keys: {} }), unsubscribe: async () => { localStorage.removeItem("fakeSub"); localStorage.dropped = +(localStorage.dropped || 0) + 1; return true; } };
    const push = { getSubscription: async () => wrap(get()), subscribe: async ({ applicationServerKey: k }) => { const o = { endpoint: "https://push.example/" + [...k].join("-"), key: [...k] }; localStorage.fakeSub = JSON.stringify(o); return wrap(o); } };
    Object.defineProperty(ServiceWorkerRegistration.prototype, "pushManager", { get: () => push }); Object.defineProperty(Notification, "permission", { get: () => localStorage.allowed || "default" }); Notification.requestPermission = async () => (localStorage.allowed = "granted");
  });
  const go = async () => { await p.locator("[data-key=clock]").tap(); await x.tap("Settings"); }, sw = p.locator('[data-key="switch morning"]'), on = () => sw.getAttribute("aria-checked");
  await x.open(); await go(); eq(await on(), "false", "a time alone is not a reminder on this phone"); eq(posts.length, 0);
  await sw.tap(); await until(async () => (await on()) === "true", "switched on"); assert.deepEqual(posts[0], { subscription: { endpoint: "https://push.example/1-2-3", keys: {} }, tz: "America/New_York" }); eq((await x.local("settings")).morning, "07:30");
  await p.reload(); await until(() => posts.length === 2, "registered again on opening"); eq(await p.evaluate(() => localStorage.dropped), undefined);
  key = "BAUG"; await p.reload(); await until(() => posts.length === 3, "registered with the new key"); eq(posts[2].subscription.endpoint, "https://push.example/4-5-6"); eq(await p.evaluate(() => localStorage.dropped), "1");
  answer = 500; await p.reload(); await until(() => posts.length === 4, "tried again"); await go(); eq(await on(), "false"); assert.match(await p.locator("main").innerText(), /could not be registered/); await x.shot("52-reminder-failed");
  answer = 200; await sw.tap(); await until(async () => (await on()) === "true", "on again"); assert.doesNotMatch(await p.locator("main").innerText(), /could not be registered/);
  await p.evaluate(() => { localStorage.allowed = "denied"; }); await p.reload(); await p.waitForSelector("h1"); await go(); eq(await on(), "false"); eq(posts.length, 5); await s.down(); await x.ctx.close();
});

test("settings shows the last backup", async () => {
  const s = await pc(); await s.seed(WEEK); const x = await phone(s), { p } = x; let backup = { at: Date.parse("2026-06-06T04:00:00-04:00"), second: true }; await p.route("**/api/health", (r) => r.fulfill({ json: { ok: true, backup } })); await x.open();
  const says = async (t) => { await p.locator("[data-key=clock]").tap(); await x.tap("Settings"); await p.locator("main").getByText(t, { exact: true }).waitFor({ timeout: 4000 }); await x.tap("More"); await x.tap("Today"); };
  await says("Last backup today 04:00."); backup = { at: Date.parse("2026-06-05T04:00:00-04:00"), second: false }; await says("Last backup yesterday 04:00. The second copy did not work."); backup = { at: null, second: true }; await says("No backup yet."); await s.down(); await x.ctx.close();
});

for (const size of [[390, 844], [375, 667]]) test(`review round: screens at ${size}`, async () => {
  const s = await pc(), keys = (x, h) => x.p.evaluate((h) => { Object.defineProperty(visualViewport, "height", { value: innerHeight - h, configurable: true }); visualViewport.dispatchEvent(new Event("resize")); }, h);
  let x = await phone(s, { size }), p = x.p; await x.open(); await x.tap(/^Set up/); await p.locator(".box").tap(); await keys(x, 336); // the question, the field and the buttons are all in view
  const box = await p.locator(".box").boundingBox(), q = await p.locator("h1").boundingBox(), act = await p.locator(".act .go").boundingBox(); eq(await p.locator("[role=radiogroup]").isVisible(), false); assert.ok(box.y - q.y - q.height < 40 && box.y + box.height <= act.y && act.y + act.height <= size[1] - 336, JSON.stringify([q, box, act]));
  await p.keyboard.type("My own thing"); await x.shot("53-setup-keyboard"); await keys(x, 0); await p.locator("h1").evaluate((e) => e.focus()); eq(await p.locator("[role=radiogroup]").isVisible(), true); eq(await p.locator("[role=radio][aria-checked=true]").count(), 0); await x.ctx.close();

  await s.seed({ ...WEEK, "idea:a": { text: "An idea", made: "2026-06-01" } }); x = await phone(s, { size }); p = x.p; await x.open(); const words = () => p.locator("#drape").textContent(), flat = (t) => t.replace(/\s/g, "");
  eq(flat(await words()), "Starttheoutlinebeforeyouopenanythingelse."); const c = await p.locator(".linebtn .s").boundingBox(), up = await p.locator(".upper").boundingBox(), top = await p.evaluate(() => Math.min(...[...document.querySelectorAll("#drape text")].map((t) => t.getBoundingClientRect().top))); assert.ok(c.y >= up.y + up.height - 2 && c.y < top + 30, `${c.y} ${top}`);
  await p.touchscreen.tap(c.x + c.width / 2, c.y + c.height / 2); await p.locator("#sheet input").fill("Call the bank first"); await x.tap("Save"); eq(flat(await words()), "Callthebankfirst"); await x.sound("changed"); await x.shot("54-changed"); await p.reload(); await p.waitForSelector("h1"); eq(flat(await words()), "Callthebankfirst");
  const more = await p.getByText("More", { exact: true }).boundingBox(); assert.ok(more.width >= 44 && more.height >= 44); eq(await p.locator(".clock svg").count(), 0);
  // focus: the timer comes first, but finishing without it works
  await x.nav("focus"); const solid = (q) => p.locator(q).evaluate((e) => getComputedStyle(e).backgroundColor === "rgb(255, 255, 255)"); eq(await solid(".act [data-key=timer]"), true); eq(await solid(".hold"), false); const [t, h] = [await p.locator(".act [data-key=timer]").boundingBox(), await p.locator(".hold").boundingBox()]; eq(Math.round(t.y), Math.round(h.y)); await x.sound("focus"); await x.shot("55-focus-first");
  await x.tap("Start timer"); eq(await p.locator(".act button").count(), 1); await x.b("Pause").waitFor(); await x.tap("Pause"); await x.nav("todo"); eq(await solid(".act .go"), true); eq(await p.getByRole("button", { name: /Add/ }).count(), 1); await x.sound("no to-dos"); await x.shot("56-todos-first"); await x.nav("body"); await x.hold(); await x.sound("body done"); await x.shot("57-body-done");
  await x.nav("focus"); await x.hold(); await x.sound("focus done"); await x.shot("58-focus-done"); eq(await p.locator("#time").count(), 0); await x.nav("mind"); await x.sound("mind"); await x.shot("59-mind");
  // the figure on pages of words, never under them
  const clear = async (n, must) => { const r = await p.evaluate(() => { const a = document.querySelector(".view>.statue")?.getBoundingClientRect(), z = document.querySelector(".page").lastElementChild.getBoundingClientRect(); return a && { gap: a.top - z.bottom, low: innerHeight - a.bottom, h: a.height }; }); if (must) assert.ok(r, n + " has no figure"); if (r) assert.ok(r.gap >= 20 && r.low >= 92 && r.h > 20, n + JSON.stringify(r)); await x.sound(n); await x.shot(n); };
  await x.tap("Today"); await x.more(); await clear("64-more", size[1] > 700); await x.tap(/^Ideas/); await clear("65-ideas", true); await x.tap("More"); await x.tap(/^Projects/); await clear("66-projects", true); await x.tap("More"); await x.tap("Habits"); await clear("67-habits", true); await p.locator("summary").tap(); await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))); await clear("67-habits-open");
  await x.tap("More"); await x.tap("Settings"); eq(await p.locator(".statue").count(), 0); for (const q of [".time input", ".switch"]) for (const b of await p.locator(q).all()) assert.ok((await b.boundingBox()).height >= 44, q); await x.shot("68-settings");
  await x.nav("year"); await x.tap("Look back"); eq(await p.locator(".page .wk canvas").count(), 1); await x.sound("look back"); await x.shot("69-look-back"); await x.nav("year"); await x.tap("Who I'm becoming"); eq(await p.locator(".beside .statue img").evaluate((i) => i.decode().then(() => i.naturalWidth)), 780); await x.sound("becoming"); await x.shot("69-becoming");
  await x.clock("2026-06-06T21:00"); await x.nav("body"); await x.tap("Today"); await x.tap(/^Close the day/); for (let i = 0; i < 3; i++) await p.locator("main form button").tap(); const tick = await p.locator(".act .tick").boundingBox(), go = await p.locator(".act .go").boundingBox(); assert.ok(tick.y + tick.height <= go.y); await x.sound("habit"); await x.shot("69-habit"); await s.down(); await x.ctx.close();
});

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true }); browser = await chromium.launch({ executablePath: find("F:/Projects/studio-control/data/cache/playwright") }); let bad = 0;
  for (const [n, f] of tests) { if (only && !n.includes(only)) continue; problems.length = 0; const t = Date.now(); try { await f(); assert.deepEqual(problems, []); console.log(`ok    ${n} (${((Date.now() - t) / 1000).toFixed(0)} s)`); } catch (e) { bad++; console.log(`FAIL  ${n}\n      ${String(e.stack).split("\n").slice(0, 14).join("\n      ")}\n      ${problems.join("\n      ")}`); for (const c of browser.contexts()) { for (const p of c.pages()) await p.screenshot({ path: path.join(os.tmpdir(), "getup-fail.png") }).catch(() => {}); await c.close(); } } }
  await browser.close(); console.log(bad ? `${bad} failed` : "all passed"); process.exit(bad ? 1 : 0);
})();
