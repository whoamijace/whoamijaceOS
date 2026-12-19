# Save a thought with Siri (iOS 27)

Takes about three minutes. Not yet tried on his iPhone.

1. Open **Shortcuts** and tap **+**. Name it **Note it**. That name is what you say to Siri.
2. Add **Dictate Text**.
3. Add **Append to Note**, and choose a note called "Get Up backup". This keeps the thought if the PC cannot be reached, because a shortcut stops at the first error.
4. Add **Get Contents of URL**. Use the Get Up address followed by `/api/capture`.
5. Tap **Show More**. Set Method to **POST**. Under Headers add `x-getup` with the value `1`. Set Request Body to **JSON** and add two text fields: `text` = Dictated Text, and `kind` = `idea`.
6. Say "Hey Siri, Note it".

- For to-dos, duplicate it, name it **Add to do**, and change `kind` to `todo`.
- Tailscale must be connected on the phone. Turn on **VPN On Demand** in the Tailscale app so it connects by itself.
- Do not add a step that opens an app, or a locked phone will ask to be unlocked.
- It can also sit on the Action button (iPhone 15 Pro and later), Back Tap, or the Home Screen.
