// The figure. One canvas; its posture is the day. Only a few pictures are unpacked at any moment.
import { $, el, calm } from "./ui.js";

const cv = $("#stage"), cx = cv.getContext("2d"), words = $("#drape");
// Posture, 14 pictures each: 0 lying, 14 sitting, 28 one knee, 42 pushing up, 56 head down, 70 standing tall, -14 resting on one elbow.
let pos = 0, tall = 0, anim = 0;
// What the current screen asks for. `roof`: bottom of the words above the figure. `line`: words along the body, or null.
let scene = { goal: 0, big: 0, roof: 240, floor: 640, large: false, line: null, visible: false, onLying: null };

// ---- pictures: the packed files stay in memory (about 4 MB in all), unpacked ones (about 4 MB each) are let go at once ----
const AHEAD = 3, files = new Map(), held = new Map(), loading = new Set();
let wanted = new Set(), drawn = null;
function file(n) {
  if (!files.has(n)) files.set(n, fetch(`/frames/${n < 0 ? "r" + -n : n}.webp`).then((r) => { if (!r.ok) throw new Error("picture " + n); return r.blob(); }).catch((e) => { files.delete(n); throw e; }));
  return files.get(n);
}
const release = () => { for (const [k, b] of held) if (!wanted.has(k) && k !== drawn) { b.close(); held.delete(k); } };
function want(n, dir) {
  wanted = new Set(Array.from({ length: dir ? AHEAD + 1 : 1 }, (_, i) => Math.max(-14, Math.min(70, n + dir * i))));
  release();
  for (const k of wanted) {
    if (held.has(k) || loading.has(k)) continue;
    loading.add(k);
    file(k).then((b) => createImageBitmap(b)).then((b) => {
      loading.delete(k);
      if (!wanted.has(k)) return b.close();
      held.set(k, b); if (k === Math.round(pos)) paint();
    }, () => loading.delete(k));
  }
}
export async function fetchAll() { for (let n = -14; n <= 70; n++) await file(n).catch(() => {}); }

// Height of the head in every 390 x 680 picture, so it can be kept below the words.
const HEADS = [509, 504, 500, 496, 476, 454, 433, 413, 396, 382, 369, 360, 354, 352, 353, 352, 348, 350, 350, 349, 349, 349, 350, 343, 310, 274, 248, 235, 237, 238, 240, 238, 236, 236, 237, 239, 242, 246, 252, 259, 262, 264, 267, 251, 235, 220, 205, 190, 175, 161, 147, 134, 122, 109, 98, 86, 76, 69, 61, 55, 48, 41, 35, 30, 25, 21, 17, 14, 11, 9, 8];
const RESTING = [509, 507, 506, 504, 500, 496, 492, 487, 478, 470, 463, 457, 453, 450, 448];
const head = (n) => (n < 0 ? RESTING[-n] : HEADS[n]), least = (tight) => ((tight ? 0.2 : 0.45) * cv.clientWidth) / 390;
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
// Is there room for this posture between the words and the floor? A standing figure stands beside them instead.
export const fits = (goal, roof, floor, large, tight = large) => (!large && goal >= 56) || floor - roof - 12 >= (640 - head(goal)) * least(tight);
// The same figure as a still picture on a page of words, cut to its own height.
export function statue(n, k) {
  const img = el("img", { src: `/frames/${n < 0 ? "r" + -n : n}.webp`, alt: "", style: `width:${390 * k}px;height:${680 * k}px` });
  return el("div", { class: "statue", "aria-hidden": "true", style: `width:${390 * k}px;height:${(680 - head(n) + 8) * k}px` }, img);
}
// Stands the figure low on a page, only where there is empty room for it.
export function standLow(goal) {
  const view = $(".view"), page = $(".page", view), end = page.lastElementChild;
  const place = () => {
    $(".statue", view)?.remove();
    const free = view.clientHeight - end.getBoundingClientRect().bottom + view.getBoundingClientRect().top - 40, k = Math.min(0.42, free / (688 - head(goal)));
    if (k >= 0.2) view.append(statue(goal, k));
  };
  page.addEventListener("toggle", place, true); place();
}

function paint(dir = 0, fresh = false) {
  const n = Math.round(pos), W = cv.clientWidth, H = cv.clientHeight;
  want(n, dir);
  const key = held.has(n) ? n : [...held.keys()].sort((a, b) => Math.abs(a - n) - Math.abs(b - n))[0];
  if (key === undefined) return;
  if (key !== n && !dir && drawn !== null && !fresh) return; // standing still: keep the old picture until the right one is here
  const up = ss(0, 14, pos), g = scene.floor + tall * 64;
  const k0 = (W / 390) * (1 - up) + up * Math.min((0.9 * W) / 390, (scene.floor - 62) / 612) * (1 + 0.1 * tall);
  const low = Math.max(least(scene.tight), Math.min(k0, (g - scene.roof - 12) / (640 - head(n))));
  const k = scene.large ? low : low + (k0 - low) * ss(42, 56, pos);
  const x = W / 2 - 195 * k + ss(38, 56, pos) * (W * 0.24 + Math.max(0, 390 - W) * 0.6) + ss(14, 28, pos) * (1 - ss(38, 56, pos)) * W * 0.045;
  cx.clearRect(0, 0, W, H); cx.drawImage(held.get(key), x, g - 640 * k, 390 * k, 680 * k);
  drawn = key; release();
}
export function size() { const d = Math.min(3, devicePixelRatio || 1); cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; cx.setTransform(d, 0, 0, d, 0, 0); paint(0, true); }

export const isLying = () => Math.abs(pos) <= 8;
const settle = () => { if (scene.line !== null && isLying()) { if (words.classList.contains("off")) drape(true); scene.onLying?.(); } };
export const finishNow = () => { cancelAnimationFrame(anim); pos = scene.goal; tall = scene.big; paint(); settle(); };
export function move(ms) {
  cancelAnimationFrame(anim);
  const to = scene.goal, big = scene.big, a = pos, b0 = tall, d = Math.abs(to - a);
  if (calm.matches || document.hidden || !scene.visible || (!d && b0 === big)) return finishNow();
  ms ??= Math.min(5200, 900 + d * 62);
  const t0 = performance.now(), dir = Math.sign(to - a);
  (function step(t) { // the picture comes from the time passed, so a slow phone skips pictures instead of slowing down
    const q = Math.min(1, Math.max(0, (t - t0) / ms)), e = q < 0.5 ? 4 * q * q * q : 1 - (2 - 2 * q) ** 3 / 2;
    if (q === 1) return finishNow();
    pos = a + (to - a) * e; tall = b0 + (big - b0) * e; paint(dir); settle(); anim = requestAnimationFrame(step);
  })(t0);
}
// While he holds: call the result with q from 0 to 1 and the posture being reached.
export function holding() { cancelAnimationFrame(anim); const from = pos; return (q, to) => { if (!calm.matches) { pos = from + (to - from) * q * q * (3 - 2 * q); paint(Math.sign(to - from)); } }; }

export function show(next, motion = true) {
  const still = !motion && anim && pos !== next.goal && scene.goal === next.goal; // a small redraw must not cut a movement short
  scene = next; cv.classList.toggle("gone", !next.visible); words.classList.toggle("gone", !next.visible);
  if (next.line === null) drape(false); else if (!words.classList.contains("off")) drape(true); // the words above may have changed height
  if (motion) move(); else if (still) paint(); else finishNow();
}

// ---- last night's words run along the body on one calm arc ----
const OUTLINE = [679, 569, 563, 564, 565, 566, 565, 562, 556, 552, 553, 554, 555, 555, 554, 552, 548, 544, 541, 537, 531, 523, 514, 510, 509, 511, 517, 530, 545, 558, 569, 573, 574, 575, 576, 577, 578, 579, 578];
const make = (tag, a) => { const n = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in a) n.setAttribute(k, a[k]); return n; };
function drape(on) {
  words.classList.toggle("off", !on);
  if (!on) return;
  const W = cv.clientWidth, k = W / 390, g = scene.floor, top = scene.roof + 12, c = document.createElement("canvas").getContext("2d");
  const label = parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.15; // room for the small "Change" above the words
  const text = scene.line.split(/\s+/).flatMap((w) => w.match(/.{1,22}/gsu) || []); // one endless word still fits
  const arc = (x) => -20 * Math.sin((Math.PI * x) / 390), base = Math.min(...OUTLINE.map((y, i) => y - arc(i * 10)));
  let fs = 46, lines;
  const wide = (l) => c.measureText(l).width * 0.965;
  const wrap = () => {
    c.font = `600 ${fs}px -apple-system,system-ui,"Segoe UI",sans-serif`; const L = [""];
    for (const w of text) { const t = (L.at(-1) + " " + w).trim(); if (wide(t) > 348 && L.at(-1)) L.push(w); else L[L.length - 1] = t; }
    return L;
  };
  const high = () => g - (640 - base + 20 + fs * 0.42 + (lines.length - 1) * fs * 1.08 + fs * 0.8) * k < top + (scene.change ? label : 0); // the top line at the crown of the arc
  while (((lines = wrap()).length > 4 || lines.some((l) => wide(l) > 352) || high()) && fs > 14) fs--;
  document.body.style.setProperty("--words", `${scene.roof + label}px`);
  if (high()) return words.replaceChildren(); // no room at all: the words above come first
  words.setAttribute("viewBox", `0 0 ${W} ${cv.clientHeight}`);
  words.replaceChildren(...lines.flatMap((l, i) => {
    let d = "";
    for (let x = 0; x <= 390; x += 10) d += `${x ? "L" : "M"}${(x + 20) * k} ${(g - (640 - base - arc(x) + fs * 0.42 + (lines.length - 1 - i) * fs * 1.08) * k).toFixed(1)}`;
    const t = make("text", { "font-size": fs * k }), p = make("textPath", { href: "#l" + i });
    p.textContent = l; t.append(p);
    return [make("path", { id: "l" + i, d, fill: "none" }), t];
  }));
  const tag = $(".linebtn .s"), t = $("text", words); if (!tag) return; // "Change" goes right above the letters it would otherwise touch
  const from = W - 24 - tag.offsetWidth, tops = [...Array(t.getNumberOfChars()).keys()].map((i) => [t.getEndPositionOfChar(i).x, Math.min(t.getStartPositionOfChar(i).y, t.getEndPositionOfChar(i).y)]);
  const near = tops.filter(([x]) => x > from), y = Math.min(...(near.length ? near : tops.slice(-1)).map((c) => c[1])) - fs * k * 0.78;
  document.body.style.setProperty("--words", `${Math.max(scene.roof + label, y)}px`);
}

// ---- small figures for the week and the year, all on one scale ----
const small = new Image(), ring = new Image(); // ring: the same figures as outlines, for a day that is not over
small.src = "/frames/small.png"; ring.src = "/frames/today.png";
export const ready = () => Promise.all([small.decode(), ring.decode()]).catch(() => {});
export const mini = (g, pose, x, ground, h, outline) => { const im = outline ? ring : small; if (im.naturalWidth) g.drawImage(im, pose * 240, 0, 240, 240, x - h * 0.565, ground - h * 1.07, h * 1.13, h * 1.13); };
export function prepare(c) { const d = Math.min(3, devicePixelRatio || 1); c.width = c.clientWidth * d; c.height = c.clientHeight * d; const g = c.getContext("2d"); g.scale(d, d); g.imageSmoothingQuality = "high"; g.globalCompositeOperation = "lighten"; return g; }
