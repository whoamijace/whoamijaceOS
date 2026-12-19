# Build brief: from approved design to the real app

Start from `F:/Projects/idea-notebook/personal-os/references/directions/b/` (index.html and frames/). Copy it into `app/public/`, then replace every piece of sample content. Do not redesign. Read `GOAL.md`, `DATA.md` and `F:/Projects/idea-notebook/personal-os/docs/research-what-sticks.md` first.

## Foundations already built and tested: use them, do not rewrite them
- `app/public/lib/db.js`: `createDb()` gives `get`, `set`, `keys`, `onChange`, `sync`, `status`, `reload`. `set` can throw when storage is full: say so plainly on screen.
- `app/server.mjs`, `app/public/sw.js`, `app/public/manifest.webmanifest`: serving, offline files, reminders, voice capture.
- The security header blocks inline scripts. Put scripts in files.

## What each screen must do with real data
**First opening.** No history and no fake days. The figure lies down under a short first line. One quick setup, skippable: what is your project right now, what counts for body (physio, exercise or rest), what counts for mind, what do you do first every morning. Sensible defaults for each. Never suggest exercises.

**Morning.** Last night's line lies along the body. Start names one thing: today's focus task. The task can be changed there. Rest is a choice, not a miss.

**Doing one thing.** As designed, hold to finish, undo. Focus has a simple timer that keeps correct time when the phone locks. It counts from ten minutes. To-dos show at most three for today, with "more" for the rest; add, edit, remove, and move to today.

**Evening.** Shows by itself from 6 pm until 4 am, and can also be opened at any time. In order: what got done; "What did you make or move forward?" (one line, can be skipped); "What's first tomorrow?" (one line). Then Lie down. The whole thing takes under 90 seconds.

**Year.** Only real days. Days before the first use are blank, never misses. Today is an outline until it is over. Touching a day shows what was done and what was made. Rest is its own mark. After a gap, show "Back on" the date as clearly as the gap.

**Capture.** One small, always reachable way to write a thought and save it as an idea or a to-do in a few seconds. The phone keyboard's microphone is the voice input. Ideas can be read, edited, turned into a to-do or removed.

**Settings.** Reached from a quiet place, not the bottom bar. Reminder times with on and off, a test reminder, the body and mind items, when the phone last synced, and a button that saves a copy of everything as a file.

## Rules
- A day runs from 4 am to 4 am on the phone's clock. Handle the app being left open overnight: when it comes back to the front on a new day, show the new day.
- No streak count, score, badge, red, or "you missed".
- Black and white only. The bottom bar stays as designed. At most one new element on the home screen: capture.
- The clock no longer switches morning and evening on a tap.
- Anything he types is text, never page code.
- Ask for reminders only after he taps to turn them on. Explain if he is in Safari and not the Home Screen app.
- Ask the phone to keep the data (`navigator.storage.persist()`) and do not claim it is guaranteed.
- If unsent changes exist, say so quietly in Settings. Do not nag.
- Works with VoiceOver names, 200% text, Reduce Motion and one thumb.

## Proof
Write `tests/app.e2e.cjs` with Playwright (`F:/Projects/noria/brand/node_modules/playwright`, Chromium under `F:/Projects/studio-control/data/cache/playwright`). Start the server on a spare port with temporary `GETUP_DATA` and `GETUP_BACKUP` folders, never the real ones. Use touch at 390 x 844 and 375 x 667 and a controllable clock. Cover: first opening, a full day, next morning, a missed day, a rest day, coming back, reload, no signal then signal, left open overnight, capture, settings, text containing `<img onerror>`, storage full.

## Added from his notebook and reset plan (read WHAT-BELONGS.md)
- **Projects.** A short list with exactly one current project. Focus shows its name above today's task. Others wait, can be renamed, made current or put away. Starting names, from his notebook: First video, Mental Gym, One startup in 2027, AI for businesses, Learn how AI works. He picks the current one in setup.
- **Mind** is one choice from a short list he can edit: explain one idea out loud for two minutes; sit quietly; read one page; picture who I'm becoming. The last choice is remembered.
- **Body** is one choice: physio, exercise he has been cleared for, or rest. No suggestions.
- **One habit at a time.** Written as "After I ___, I ___". The current one shows as a single line with a tick, in the morning or the evening, whichever it belongs to. Habits that feel easy fold away into one line. "This feels easy now" offers the next. Order from his plan: phone charges outside the bedroom (night); three lines in the evening, which this app is (night); a glass of water (morning); one protein food (morning); five minutes outside (morning); one page (morning). It never counts towards the figure and never shows as missed.
- **Evening, final order:** what got done; "What did you make or move forward?"; "How did today feel?" (optional, one line, no score); "What's first tomorrow?"; tonight's habit; Lie down. After lying down: "Phone goes on its charger now."
- **Sunday look back.** Offered quietly on Sunday, can be opened any time from Year. Shows what he made that week, days with focus, and days he came back. One question: keep, shrink or drop something? Saves one line.
- **Who I'm becoming.** One quiet page, reached from Year: who that person is, in his words; the one big thing for 2027; why. Empty until he writes it.
- **Talk to someone.** A small plain link at the end of the evening and in Settings: call or text 988, or call 911 in immediate danger. Always there, never triggered by what he types.
- **More** (reached from the same quiet place as Settings): Ideas, Projects, Habits, Settings. The bottom bar stays at five.
- Keep the home screen as empty as the chosen design. If something does not fit, it goes in More.

## iPhone facts to build to (checked against official sources 2026-12-19, iOS 27.3)
- **Pictures:** 85 frames at 780 x 1360 are about 360 MB once decoded. Keep the files cached but hold only a few decoded frames: the current pose, plus the ones just ahead during a movement, then release them. `await img.decode()` before drawing. One canvas, reused.
- **Movement:** choose the frame from elapsed time, never one per callback. Low Power Mode runs at about 30 frames a second. Stop and save on `visibilitychange` to hidden.
- **Hold button:** `-webkit-user-select: none` as well as `user-select`, `-webkit-touch-callout: none`, `touch-action: none` on that button only and set beforehand, `setPointerCapture`, reset on `pointercancel`. Letting go early does nothing. Keep the way to finish without holding.
- **Screen edges:** `viewport-fit=cover`, `env(safe-area-inset-*)` inside `max()`, status bar `black-translucent`, the same black on `html` and `body`, `overscroll-behavior: none`. Never block zoom.
- **Keyboard:** fields at 16 px or larger. The keyboard hides fixed bottom elements, and `dvh` does not help: move the field using `visualViewport` height and offset with its resize and scroll events.
- **Reduce Motion:** check it in script and listen for changes. Show the finished pose.
- **Vibration:** do not rely on it. It does not work for web apps on current iPhones.
- **Storage:** the phone can wipe all of the site's storage at once, so a second copy in the browser is not a backup. The PC is.
