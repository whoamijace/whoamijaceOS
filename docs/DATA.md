# What the app stores

Every record has a name, a value and the time it was changed. The newest change wins. Dates are the phone's local date, and a day ends at 4 am, not midnight.

| Name | Value |
|---|---|
| `settings` | `{ morning: "07:30" or null, evening: "21:30" or null, body: [choices], mind: [choices] }` |
| `start:DATE` | `true` once he taps Start |
| `rest:DATE` | `true` on a rest day |
| `done:DATE:AREA` | `true` or `false`; AREA is `body`, `mind`, `todo` or `focus` |
| `focus:DATE` | `{ task, min, from }`, the one project task for that day; `min` is the minutes so far or null, `from` is when a running timer began |
| `closed:DATE` | `true` once he lies down for the night, with or without a line |
| `line:DATE` | the sentence written that night, shown the next morning |
| `made:DATE` | what he made or moved forward that day, one line: the proof |
| `todo:ID` | `{ text, made: DATE, day: DATE or null, done: DATE or null, gone: true when removed }` |
| `idea:ID` | `{ text, made: DATE, sorted, gone }`; `sorted: true` once he has looked at it in the Sunday look back |
| `felt:DATE` | one optional line about the day |
| `project:ID` | `{ name, now: true or false, next, gone }`; `next` is one optional next step; at most one has `now` |
| `habit:ID` | `{ after, do, when: "morning" or "night", order, state: "now", "easy" or "later" }`; at most one is `now` |
| `did:DATE:ID` | `true` when that habit was done |
| `pick:DATE` | `{ body, mind }`, which choice he made that day |
| `week:DATE` | `{ text }` from the look back, under that Sunday's date |
| `me` | `{ who, big, why }` |
| `first` | the first DATE the app was used; days before it are blank, never misses |
