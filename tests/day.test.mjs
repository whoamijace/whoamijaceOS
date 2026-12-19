process.env.TZ = "America/New_York"; // a place with clock changes, whatever this PC is set to
import test from "node:test";
import assert from "node:assert/strict";
import { dayOf, addDays, isEvening, weekday, monthLength, sundayFor, focusMinutes, focusClock, format } from "../app/public/lib/day.js";
import { dayOf as serverDay } from "../app/lib/reminders.mjs";
const at = (s) => new Date(s);

test("a day runs from 4 am to 4 am, over month and year ends", () => {
  for (const [t, d] of [["2026-12-19T03:59", "2026-12-18"], ["2026-12-19T04:00", "2026-12-19"], ["2026-12-19T23:59", "2026-12-19"], ["2027-01-01T03:59", "2026-12-31"], ["2027-01-01T04:00", "2027-01-01"], ["2026-05-01T01:00", "2026-04-30"]]) assert.equal(dayOf(at(t)), d, t);
});
test("clock changes in March and November do not move the day", () => {
  for (const [t, d] of [["2026-03-08T01:59", "2026-03-07"], ["2026-03-08T03:30", "2026-03-07"], ["2026-03-08T04:00", "2026-03-08"], ["2026-03-09T03:59", "2026-03-08"], ["2026-11-01T01:30", "2026-10-31"], ["2026-11-01T03:59", "2026-10-31"], ["2026-11-01T04:00", "2026-11-01"], ["2026-11-02T03:59", "2026-11-01"]]) assert.equal(dayOf(at(t)), d, t);
  assert.equal(dayOf(new Date(Date.parse("2026-11-01T01:30:00-05:00"))), "2026-10-31"); // the second 1:30 that night
  assert.equal(addDays("2026-03-07", 1), "2026-03-08"); assert.equal(addDays("2026-03-08", 1), "2026-03-09");
  assert.equal(addDays("2026-11-01", 1), "2026-11-02"); assert.equal(addDays("2026-11-02", -1), "2026-11-01");
});
test("the phone and the PC agree on every hour of a year", () => {
  for (let t = +at("2026-01-01T00:00"); t < +at("2027-01-02T00:00"); t += 18e5) assert.equal(dayOf(new Date(t)), serverDay(new Date(t)));
});
test("month ends and leap days", () => {
  assert.equal(addDays("2028-02-28", 1), "2028-02-29"); assert.equal(addDays("2028-02-29", 1), "2028-03-01"); assert.equal(addDays("2027-02-28", 1), "2027-03-01");
  assert.equal(dayOf(at("2028-03-01T02:00")), "2028-02-29"); assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.deepEqual([monthLength(2028, 2), monthLength(2027, 2), monthLength(2026, 4), monthLength(2026, 12)], [29, 28, 30, 31]);
});
test("evening, weekdays and the look back's Sunday", () => {
  assert.deepEqual(["17:59", "18:00", "23:00"].map((t) => isEvening(at(`2026-12-19T${t}`))), [false, true, true]);
  assert.deepEqual(["03:59", "04:00"].map((t) => isEvening(at(`2026-12-19T${t}`))), [true, false]);
  assert.equal(weekday("2026-12-20"), 0); assert.equal(format("2026-04-02"), "Thu 2 April");
  assert.equal(sundayFor("2026-12-20", "2026-12-01"), "2026-12-20"); assert.equal(sundayFor("2026-12-23", "2026-12-01"), "2026-12-20"); assert.equal(sundayFor("2026-12-23", "2026-12-22"), "2026-12-27");
});
test("the focus clock keeps time through a lock, pause and a forgotten timer", () => {
  assert.equal(focusClock(0), "10:00"); assert.equal(focusClock(0.5), "9:30"); assert.equal(focusClock(10), "10:00"); assert.equal(focusClock(12.25), "12:15");
  assert.equal(focusMinutes({ min: 3, from: 0 }, 6e4), 3); assert.equal(focusMinutes({ min: 3, from: 1000 }, 1000 + 12e4), 5);
  assert.equal(focusMinutes({ min: null, from: 5000 }, 1000), 0); assert.equal(focusMinutes({ from: 1 }, 9e7), 240); assert.equal(focusMinutes(undefined, 1), 0);
});
