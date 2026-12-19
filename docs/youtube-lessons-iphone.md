# YouTube lessons for Get Up on iPhone

Checked 2026-12-19 for iOS 27.3. **Kept 7 of 84 rules**, grouped into five points. Of the rest, 8 are outdated or wrong, 25 belong to another product or tool, and 44 are common knowledge, already confirmed, or don't change this app.

The app's screens were not written yet (`app/public/index.html` was a one-line stub), so "to do" means for the builder.

## Kept

**1. Prove that updates arrive** ([8:55](https://youtu.be/ebflykFHCkg?t=535), [13:56](https://youtu.be/VEjRhRArVR4?t=836))
- Done: the version comes from the file contents (`app/server.mjs:31-37`). The new version takes over at once (`app/public/sw.js:6,10`).
- **To do:** iPhones can bring the app back without loading the page, and the browser [checks for updates mainly on page load](https://web.dev/articles/service-worker-lifecycle). Call `registration.update()` when the app returns to the front. On `controllerchange`, reload once, but not on the first install, while he is typing, or during a hold or focus timer.
- Test: change something obvious, reopen the installed app, and see it change.

**2. Test offline properly** ([15:59](https://youtu.be/ebflykFHCkg?t=959), [23:59](https://youtu.be/ebflykFHCkg?t=1439))
- Done: files are saved on the phone (`app/public/sw.js:5,15`).
- Test on the iPhone: open once online, turn off Wi-Fi and mobile data, close the app fully, then reopen from the Home Screen. An "offline" message proves nothing. Airplane Mode alone is not enough, because [Wi-Fi can stay on](https://support.apple.com/en-us/108785).

**3. Test that offline entries reach the PC** ([24:44](https://youtu.be/ebflykFHCkg?t=1484))
- Done in code: unsent changes are kept (`app/public/lib/db.js:22,49`) and tested in `tests/db.test.mjs:12`.
- Test on the iPhone: add an entry during test 2, reconnect, and check it on the PC.

**4. Sync when the signal returns** ([36:11](https://youtu.be/1zWURuqUP9s?t=2171))
- Partly done: `db.js:28` syncs only after a change. Nothing retries a failed send.
- **To do:** call `db.sync()` on opening, on returning to the front, and on the `online` event. Never skip a sync because `navigator.onLine` is false: [it is unreliable](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/onLine).

**5. Simple browser storage is small** ([6:04](https://youtu.be/1zWURuqUP9s?t=364))
- The app uses `localStorage` (`db.js:3`), [limited to 5 MiB](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria). A simulated busy year took about 0.7 million characters, so roughly 3.5 to 7 years of room.
- Done: a full store raises an error (`db.js:23-27`). No change now. Move to IndexedDB if saved data passes 2 million characters.

## Ignore these claims

- Notifications don't work on iPhone web apps (2020 video). They do, once the app is on the Home Screen.
- A web app must have a manifest and service worker to be installed. Not since iOS 26. Offline use still needs the service worker.
- Background Sync will send data later. iPhones don't support it.
- Only Safari can add to the Home Screen. [Other browsers can too](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/).
- Offline support can't be tested in Safari. Service workers run there, but test the installed app because its storage is separate.

**Current, but wrong for this app:** "always load from the network first". The PC may be asleep, so opening from the phone's copy is right.

**Not settled:** whether the old Firebase sending address still works. The app doesn't use it.
