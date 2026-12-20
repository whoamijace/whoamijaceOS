# Get Up: handoff

Started 2026-12-19. A private daily app for the owner's iPhone, from idea 4 (Personal OS) in `F:/Projects/idea-notebook`. The design was chosen by the owner on 2026-12-19: one carved white figure in black space whose posture is the day.

**Home since 2026-12-19:** `D:/whoamijaceOS`, git repo https://github.com/whoamijace/whoamijaceOS (public; `data/` is never committed). The old folder is kept, not deleted, as `F:/Projects/get-up-old`. `data-snapshot-1603/` here is an earlier copy of the data, kept aside.

## Run it
- Start: `powershell -ExecutionPolicy Bypass -File start.ps1`. Server on 127.0.0.1:8900, phone through Tailscale on https port 8901. Never Funnel.
- It does not start by itself with Windows. That needs the owner's yes.
- Tests: `npm test`, then `node tests/app.e2e.cjs` (real touches in a phone-sized browser, about six minutes).

## Where things are
- `docs/GOAL.md` what finished means. `docs/WHAT-BELONGS.md` what went in, what stayed out, and why. `docs/DATA.md` what is stored.
- `docs/SIRI.md` the Siri steps. `docs/research-what-sticks.md`, `docs/youtube-lessons-*.md`, `docs/KNOWLEDGE-GAPS.md` the research.
- `app/server.mjs` and `app/lib/` run on the PC. `app/public/` is the phone app. Changing a file there updates the phone by itself.

## His data
- The phone keeps a full copy and works without signal. The PC copy is `data/store.json`.
- A backup is written every hour into that day's file: `data/backups/` (60 days) and `D:/Archives/Backups/get-up/`.
- **To restore:** stop the server, move `data/store.json` aside (do not delete it), copy the chosen backup to `data/store.json`, start again. Each backup carries a new id, so the phone notices and both sides fill in what the other is missing. If both hold a record, the newest change wins.
- Backups never hold the push private key. Restoring push.json from a backup makes new keys, so turn reminders on again on the phone.
- `data/push.json` holds the private reminder keys. Never print or share it.
- There is no login. Any device he allows on his own Tailscale network can open it.

## Rules
- Never publish, never Funnel, never add streaks, scores or scolding.
- Weed, medication, breakup and health details stay out unless he asks.
- No exercise suggestions: he writes what his physio gave him.

## Gym section (design only, 2026-12-19)
- Owner chose the guided session and said yes to streaks, scores and scolding, for the gym. Design and pictures: `docs/gym/`. Waiting for his approval; nothing is built and his numbers are not in the app yet.
- If approved, this changes two rules above, for the gym only: no streaks, scores or scolding, and no exercise suggestions.
