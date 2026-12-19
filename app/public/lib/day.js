// Day logic. A day is a "YYYY-MM-DD" name and runs from 4 am to 4 am on the phone's clock.
const pad = (n) => String(n).padStart(2, "0");
const utc = (day) => Date.parse(day + "T00:00:00Z");

export const DAY_STARTS = 4, EVENING_STARTS = 18;
export function dayOf(date) {
  // Counted on the calendar, not in hours, so the clock changes in March and November cannot shift it.
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() - (date.getHours() < DAY_STARTS ? 1 : 0), 12);
  return makeDay(d.getFullYear(), d.getMonth() + 1, d.getDate());
}
export const isEvening = (date) => date.getHours() >= EVENING_STARTS || date.getHours() < DAY_STARTS;
export const addDays = (day, n) => new Date(utc(day) + n * 864e5).toISOString().slice(0, 10);
export const weekday = (day) => new Date(utc(day)).getUTCDay(); // 0 is Sunday
export const monthLength = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate(); // month 1 to 12
export const makeDay = (year, month, n) => `${year}-${pad(month)}-${pad(n)}`;
export const clock = (date) => `${date.getHours()}:${pad(date.getMinutes())}`;
export const format = (day, options = { weekday: "short", day: "numeric", month: "long" }) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options }).format(utc(day));
// The Sunday a look back belongs to: today on a Sunday, otherwise the last one, or the coming one in the first week.
export function sundayFor(today, first) {
  const back = addDays(today, -weekday(today));
  return back >= first ? back : addDays(back, 7);
}

// Focus time is worked out from when it began, so a locked phone loses nothing.
// shortcut: one sitting counts four hours at most, so a timer left running cannot claim a whole day
export const focusMinutes = (f, now) => (f?.min || 0) + (f?.from ? Math.min(240, Math.max(0, (now - f.from) / 6e4)) : 0);
// Counts down the first ten minutes, then shows the whole time.
export function focusClock(minutes) {
  const s = Math.floor(minutes * 60 + 1e-6), left = 600 - s, show = left > 0 ? left : s;
  return `${Math.floor(show / 60)}:${pad(show % 60)}`;
}
