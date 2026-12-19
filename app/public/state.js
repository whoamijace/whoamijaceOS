// The one shared state: which day and screen he is on, his records, and how a change is saved.
import { createDb } from "./lib/db.js";
import { makeModel } from "./lib/model.js";
import { dayOf, isEvening } from "./lib/day.js";
import { toast } from "./ui.js";

export const db = createDb(), m = makeModel(db);
export const S = { day: dayOf(new Date()), view: "home", evening: false }; // evening: opened by hand before 6 pm
export const app = { render() {}, large: false }; // filled in by app.js
export const go = (view) => { S.view = view; app.render(); };
export const isEve = () => S.evening || m.day(S.day).closed || isEvening(new Date());
export const newId = (kind) => `${kind}:${crypto.randomUUID()}`;

let mine = false;
export const savingHere = () => mine;
// Saves pairs of [name, value]. False means the phone refused, and the person has been told.
export function put(...pairs) {
  mine = true;
  try { for (const [k, v] of pairs) db.set(k, v); return true; }
  catch { toast("This phone is out of space, so that was not saved. Free some space, then try again."); return false; }
  finally { mine = false; }
}
