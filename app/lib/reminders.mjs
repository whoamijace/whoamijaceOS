// Decides which reminder is due. Pure, so it can be tested without waiting for the clock.
const pad = (n) => String(n).padStart(2, "0");
// The same moment as the phone's wall clock shows it; without a zone, this PC's.
const wall = (d, tz) => (tz ? new Date(new Date(d).toLocaleString("sv-SE", { timeZone: tz }).replace(" ", "T")) : new Date(d));
export const dayOf = (d, tz) => { const x = wall(d, tz); x.setHours(x.getHours() - 4); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
const before = (day) => dayOf(new Date(`${day}T12:00`).getTime() - 864e5);
const WINDOW = 90; // minutes: a PC that was asleep may still send, but never hours late

export function due(moment, get, sent = {}, tz) {
  const now = wall(moment, tz);
  const s = get("settings"), day = dayOf(now);
  if (!s) return null;
  for (const kind of ["morning", "evening"]) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(s[kind] || "") || sent[kind] === day) continue;
    const [h, m] = s[kind].split(":").map(Number);
    const at = new Date(`${day}T00:00`); at.setHours(h < 4 ? h + 24 : h, m);
    const late = (now - at) / 6e4;
    if (late < 0 || late > WINDOW || get(`rest:${day}`)) continue;
    if (kind === "morning") {
      if (get(`start:${day}`)) continue;
      return { kind, day, title: "Get up", body: get(`line:${before(day)}`) || "One thing to start. Open when you're ready." };
    }
    if (get(`line:${day}`) || get(`closed:${day}`)) continue;
    return { kind, day, title: "One line for tomorrow", body: "Close the day. It takes a minute." };
  }
  return null;
}
