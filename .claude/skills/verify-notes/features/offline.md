# Offline

When the browser loses its connection, the header says so, the editor keeps the draft and holds autosave without showing a problem, and a note opened while offline says it will open once the connection is back. Back online, the header says so for 3 seconds, the draft saves itself, and the note opens without Try again.

## Sub-features

- `offline-header` shows `You're offline. Changes can't be saved until you reconnect.` in a `status` in the header, and only `You're offline.` under 640px wide (the rest stays for screen readers). Back online it reads `You're back online.` for 3 seconds, then empties.
- `offline-editor` holds autosave, shows `Offline. Saves when you're back online.` in the editor's status and no `alert`, and saves the draft on reconnect. A save that fails because the connection dropped mid-request shows no alert while offline and is retried on reconnect.
- `offline-leave` finishes a leave started while offline once the save on reconnect goes through.
- `offline-note` shows the heading `You're offline`, `This note will open when you're back online.` and a link `All notes`, with no `Try again`, and the tab title `You're offline · Notes`. The note opens by itself on reconnect.

## How to get to it (user POV)

- Turn off Wi-Fi while editing a note, then turn it back on.
- Open a note from the list while offline.

## Driving it with verify.mjs

Preconditions:

- Baseline run, seeded. Note `Groceries`' id with `V api GET /api/notes`.

- **Open.** Run `V browser open /notes/<groceries id> --run <id>` and `V browser expect --role form --name "Edit note" --text "All changes saved" --run <id>`.
- **Connection drops.** Run `V browser network --offline --run <id>`, then `V browser expect --role status --text "You're offline." --run <id>`.
- **Edit.** Run `V browser fill --role textbox --name "Note" --value "Written with no connection" --run <id>` and `V browser wait --ms 2500 --run <id>`, past autosave's delay. Expect `--role form --name "Edit note" --text "Offline. Saves when you're back online."` and `V browser expect-gone --role alert --run <id>`. `V api GET /api/notes/<groceries id>` still shows the old body. Screenshot it.
- **Connection returns.** Run `V browser network --online --run <id>`, then expect `--role status --text "You're back online."` and `--role form --name "Edit note" --text "All changes saved" --timeout 15000`. `V api GET` shows `Written with no connection` one version higher. After 3 seconds, `V browser expect-gone --role status --text "You're back online." --run <id>`.
- **Note while offline.** Open `/`, run `V browser network --offline --run <id>`, then click `--role link --name-has "Reading list"` and expect `--role heading --name "You're offline"`. `V browser expect-gone --role button --name "Try again" --run <id>`. Run `V browser network --online --run <id>` and expect `--role textbox --name "Title"`.

## Gotchas

- `network --offline` tells the page it's offline (`navigator.onLine` reads false and an `offline` event fires) and stops the API, so requests fail too. Chromium drops real network emulation whenever a CDP client disconnects, and every command is its own client, so it can't be held across commands.
- A full page load undoes the override while the API stays stopped, so the page then thinks it's online and shows the server-unavailable states instead. While offline, move around by clicking links, never `V browser open`.
- Always run `network --online` before `cleanup` or the next recipe. It starts the API again before telling the page it's back, so the reconnect's save and reloads go through.
- The header's status is empty while online, so `expect --role status` without `--text` matches it as well as the editor's. Scope the editor's status with `--role form --name "Edit note" --text …`.
