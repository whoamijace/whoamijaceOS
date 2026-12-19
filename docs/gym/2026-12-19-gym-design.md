# Gym in Get Up: design

Written 2026-12-19. **Status: draft, waiting for the owner's approval. Nothing is built.**
"Owner" marks what he said. "Call" marks a decision Claude made for him to check.

## Why
Owner: "that's going to be a big part of me getting my life back on track." He wants his real workout numbers in the app, a way to track and log progress, and proof that he is doing it. His 12-week goal is consistency. Building muscle comes second.

## Goals
- Log a full session on the phone between sets, mostly with taps, with no signal.
- Always show what to lift next and why.
- Show each lift going up, starting with the real 19 Dec numbers.
- Streaks, scores and scolding (Owner, 19 Dec: yes).

## Not in this version
Talking to log, food tracking, Garmin, photos, body weight charts, a third gym day, Muay Thai, coach voice.

## What would make it a failure
- Pushing him to train through pain, or before he is cleared.
- Making him go heavier to earn points.
- Taking longer to log a set than to rest from it.
- Losing a session.

## Approaches
- A. Notebook: type weights and reps. Simplest, but he decides every next weight.
- **B. Guided session: chosen by the owner, 19 Dec.** One lift at a time, filled in ahead, next weight worked out from how the set felt.
- C. Talk to log. Fast, but a loud gym or no signal breaks it. Possible later addition.

## Screens
Gym lives inside Body (Call). Black, white and the carved figure, same type and buttons as the app. Pictures: `shots/`.
1. **Body on a gym day.** The first lift with the full list one tap away, the streak, the figure, and Start. Physio and Rest stay available under Change. On other days Body works as now, with "Train today anyway" and "Progress".
2. **Check first.** Ankle: Fine or Hurts. Still sore: No, A bit, or Hard to move. Then one skippable warm-up screen from the plan. Warm-up sets are never logged.
3. **One lift.** Last time, today's target, weight and reps with minus and plus, then "How many more could you do?" 0, 1, 2, 3, 4, 5+, with nothing chosen ahead. Done works without an answer, but then the weight cannot go up. (The first sketch had four groups. Six single numbers match the plan's targets.) The weight changes in that machine's steps; tapping the number types it.
   - "Something hurts" is always at the top, away from Done. Swap and Skip are under Other.
   - The bottom navigation is hidden during a session. Leaving keeps the place.
4. **Rest.** Counts down 2 minutes and shows what is next. Can be skipped. Worked out from a start time, so locking the phone is fine. It cannot ring while the phone is locked.
5. **Finished.** Score, what changes next time and why, the streak. Body is marked done, and the figure rises to the day's real posture. The seated stretches are offered, not scored.
6. **Progress.** One row per lift: first weight, weight now. Tap a lift for every session. Past sets can be corrected; targets are then worked out again.

## The plan inside
Source: `F:/Projects/fitness/docs/2026-12-19-upper-body-comeback-plan.md`. If this and that plan disagree, the plan wins.
- Day A both days for training weeks 1-4. Day B joins on Wednesday from week 5.
- Short session: chest press, row, pulldown, 1 set each. Counts as a full session for the streak.

| Training weeks | Sets | Reps | Least left |
|---|---|---|---|
| 1-2 | 1, a second is offered | 15-20 | 4 |
| 3-4 | 2 | 12-15 | 3 |
| 5-8 | 2, a third is offered | 10-12 | 2 |
| 9-12 | 2, a third is offered | 8-12 | 1 |

- **Which week it is (Call).** 19 Dec is the first session, before week 1. Week 1 starts 21 Dec. A training week is a week with at least one session, so missed weeks never move him to harder work. After week 12 the last row stays until he changes it.
- **Day A or B (Call).** From week 5 they alternate, starting with B, whatever day he trains.
- **Cable row** in Day B stays swapped for the chest-supported row until his PT clears pushing through the foot.
- **More than 14 days since the last session (Call):** the count restarts at week 1 and every weight drops about 20%, rounded down to a step.

### Next target, checked in this order
A session is judged by the target it showed, not by a later stage's range. Only planned sets count. Optional sets are kept in the history but never block, lower or raise anything. Sets at the weight of the last planned set are the ones judged.
1. **Down:** any set with 0 left, or below the shown reps with fewer left than asked. Weight drops about 10%, at least one step.
2. **Up:** every planned set reached the top of that stage's range with enough left. One step up, never more, even if it felt very easy. Reps restart at the bottom of the range.
3. **Same:** anything else. Aim for 1 to 3 more reps than last time, never above the top of the range.
- At a stage change the result above still applies, then the reps become the new stage's range.
- **Sore "A bit" today:** an earned increase waits, unlost, for the next session he is not sore.
- If a set ends with 0 left, the next set of that lift is offered one step lighter.
- Sets stopped for pain never change a target. Reps left not given: the weight never goes up from that set.
- A step is 5 lb until he sets it for that machine (Call).
- Abs use reps only: at the top of the range, stay there. They start at 15 and 20; the top is 20 and 25 (Call).
- A swapped machine, a new lift, or a different pulldown grip keeps its own history. The first time: that stage's reps, a light weight he picks, stop with 5 left.
- The first targets are exactly the Wednesday 23 Dec table in the plan. The rules start after that session.

## Safety, above everything else
- Upper body and abs only. Leg press, leg extension and bike appear as locked. Unlocking asks who cleared it, the date, and the weight and limits they gave. Nothing in the app can guess those. Unlocked leg work is an optional add-on after the upper body, as in the plan (Call): never scored, never raised by the app above the cleared weight, bike logged in minutes.
- Ankle "Hurts" at the check: no workout that day, and the week pauses by itself. It says to call his PT or surgeon.
- "Something hurts" during a set: the session ends and what he did is saved. The week pauses by itself. Body counts as done if at least one set was logged. New ankle pain, calf swelling, warmth or redness: call the doctor the same day. Chest pain or trouble breathing: call 911.
- "Hard to move": suggests another day. "A bit": no weight goes up that day.
- None of these can cost a streak or points, or bring a scolding.

## Streak
- Counts weeks, Monday to Sunday, with two sessions. Gym days start as Wednesday and Saturday; any two days count. He can change the days.
- Two sessions on back-to-back days are allowed but the app suggests a day between.
- **Paused week:** hurt, sick or away. It neither adds nor breaks, and still counts if he gets two sessions in. Pain pauses it automatically; sick or away he taps himself, no proof asked.
- The week of 14 Dec is a starting week: today's session shows, and nothing is missed. The first countable week starts 21 Dec.
- A break shows the old best next to the new start. History is never erased.

## Score
Each session is scored out of 100 (Call). Points are split evenly over the planned sets. Each set gives half for being done and half for doing it right: at least the reps shown, with at least the asked number left. Rounded once at the end. Extra sets cannot lower it.
- So going too heavy loses points, and skipping a lift loses points. Swapping does not.
- A short session is scored on its three lifts.
- A session stopped for pain has no score. 19 Dec has no score, because some reps were never given; it shows as "First session". Later, a set with no answer for reps left earns only its first half.
- Weight and reps going up are shown as real numbers, never mixed into the score.

## Scolding
Direct about the choice, never about him as a person. Shown on the Body screen only, once per miss, and gone after he answers or trains.
- Gym day, after 6 pm, nothing logged: "It's Wednesday. You said you'd train." Buttons: Start, Short session, Not today.
- Not today asks why: **Hurt or sick** (pauses, "Rest. The streak is safe."), **Moving it** (pick a day, no comment), **Don't feel like it** ("That's not a reason to skip. Do three lifts, then decide.").
- A missed week: "One of two last week. That ended your 3-week streak. Two this week starts the next one."
- Never: insults, his body, his past, guilt about his health, or the same line twice in a row.
- He can turn scolding off in Settings. A rest day marked on Today counts as an answer.
- The reminder on a gym day is one plain line ("Gym today. Chest press first."), at a time he picks, off until he turns it on. Scolding never appears on the lock screen.

The rest of Get Up keeps its rule of no streaks, scores or scolding (Call). This applies to the gym only.

## His 19 Dec numbers
Added as the first session once the app can hold them. Reps he never gave stay blank, "perfect" stays as his words, and nothing is filled in by guessing. Body is marked done for 19 Dec. Face pulls are left out until he says whether he did them.

## Stored records
Same small records as the rest of the app (phone keeps a full copy, newest change wins). Added to `docs/DATA.md` when built.
- `lift:ID` `{ name, kind: "weight", "reps" or "minutes", each: "hand" or null, step, day: ["A","B"], order, swaps, locked, cleared }`
- `gym:DATE` `{ began, ended, plan: "A", "B" or "short", lifts: [IDs planned], ankle, sore, stopped }`
- `set:DATE:ID:N` `{ w, r, left, note, gone }`, one record per set, saved the moment Done is tapped
- `gymweek:MONDAY` `{ paused: "hurt", "sick" or "away" }`
- `gymmiss:DATE` `{ answer, to }`
- `gymplan` `{ days: [3, 6], scold: true, reminder: null }`
Targets, streak and score are always worked out from these, never stored, so a correction fixes everything.

## How it will be checked
- The target, streak and score rules get their own tests first, including every line above and 19 Dec to 23 Dec giving the plan's table.
- Every screen tapped at 390 x 844 and 375 x 667, offline, and after closing the app mid-session.
- Built and tested on a copy. His live data gets a backup before the first real change.
- A separate reviewer checks code and design. A real iPhone check needs him.

## Left to the builder
File layout (likely `lib/gym.js` for rules and `gym.js` for screens), button wording, exact spacing, how Progress draws its lines.
