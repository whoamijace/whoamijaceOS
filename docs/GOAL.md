# Get Up: goal for the first real version

Written 2026-12-19, overnight, at the owner's request: "figure out the tools ... to actually develop this into an app that I can put on my phone", "make my life more efficient", "set your goal and keep looping".

## Goal
By the morning he can add Get Up to his iPhone Home Screen from a private link, use it for a real day, and never lose what he entered.

## Finished means all of these are checked
1. The chosen design is intact. The figure, the hard light and the words along the body match the version he picked.
2. Real dates and real entries. No invented history. An empty first day makes sense on its own.
3. His own to-dos, focus task, body and mind items can be typed and changed. Nothing is hard coded.
4. Closing, reloading and restarting the PC lose nothing.
5. It opens and works with no signal, then catches up by itself.
6. The PC keeps a daily copy, and a second copy on another drive. A restore has been tried.
7. A morning and an evening reminder can be turned on, and neither is sent when it is not needed.
8. Any thought can be captured in a few seconds, as a to-do or an idea.
9. Every control is tapped at 390 x 844 and 375 x 667, with no errors.
10. A separate reviewer checks the code, and another checks the design.
11. Reachable only on his own Tailscale network.

## Not decided for him
- Starting by itself when the PC starts (a scheduled task): needs his yes.
- A native iPhone app: costs money and needs his Apple account.
- Connecting calendar, bank, work timecard or a voice assistant: to talk through first.
- What counts as "done" in each area. Version one uses defaults he can change.

## How it is built
- A web page saved to the Home Screen, served by a small program on his PC, reached over Tailscale. Same pattern as Ledger and Lister.
- The phone keeps its own full copy and syncs small records, newest wins.
- Port 8900 on the PC, private https 8901.

## Result, 2026-12-19 morning
Checked in a phone-sized Chromium browser, not on a real iPhone.
- 1, 2, 3, 4, 5, 8, 9: met. 45 logic tests, 24 touch walk-throughs at both sizes, 80,000 random sync runs with nothing lost.
- 6: met. Restore practised with the real server on throwaway data.
- 7: the switches, timing and "not needed" rules are tested. No real reminder has reached an iPhone yet.
- 10: two rounds each of code and design review. The second code review said yes for one iPhone; its five findings were then fixed and retested, not reviewed a third time. Design: five small fixes made after the second round, not reviewed again. Left for later: no figure on the Sort screen, "Look back" sits below the fold on small phones.
- 11: met. Listens on this PC only; Tailscale serve, no Funnel.
