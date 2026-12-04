# Server unavailable

If the server goes away while the user is editing, the editor says so, keeps the draft on screen, and offers Try again. Pages that can't load their data say the same and offer Try again instead of going blank.

## Sub-features

- `offline-save` keeps the draft and shows `Not saved` when a save can't reach the server.
- `offline-retry` saves the kept draft once the server is back.
- `offline-list` shows `Couldn't load your notes. Check your connection, then try again.` with `Try again` on the list.
- `offline-tags` shows `Couldn't load tags.` with `Load tags again` in the sidebar.
- `offline-note` shows the heading `Note unavailable`, `Couldn't reach the server to load this note.`, `Try again` and a link `All notes` when a note can't load.

## How to get to it (user POV)

- Edit a note while the network or server is down, then choose `Try again` when it's back.
- Open `/` or a note while the server is down.

## Driving it with verify.mjs

Preconditions:

- Baseline run, seeded. Note `Groceries`' version with `V api GET`.

- **Open.** Run `V browser open /notes/<groceries id> --run <id>` and expect `All changes saved` in the status.
- **Server goes away.** Run `V api-stop --run <id>`.
- **Edit.** Run `V browser fill --role textbox --name "Note" --value "Written offline" --run <id>`, then `V browser expect --role alert --text "Couldn't reach the server. Your changes are still here." --timeout 15000 --run <id>`. The status reads `Not saved` and `V browser value --role textbox --name "Note"` still prints `Written offline`.
- **Proof of the failure.** Run `V browser screenshot --path server-unavailable/offline.png --run <id>`.
- **Server returns.** Run `V api-start --run <id>`.
- **Retry.** Run `V browser click --role button --name "Try again" --run <id>` and expect `All changes saved` in the status. `V api GET /api/notes/<groceries id>` shows `Written offline` one version higher.
- **List while down.** Run `V api-stop --run <id>`, `V browser open / --run <id>` and `V browser expect --role alert --text "Couldn't load your notes." --timeout 15000 --run <id>`. The sidebar shows `Couldn't load tags.` and a button `Load tags again`: check it with `V browser expect --role navigation --name "Notes by tag" --text "Couldn't load tags." --run <id>`. Then `V api-start --run <id>`, click `Try again`, and expect the `All notes` list and the link `shopping, 1 note`, because `Try again` reloads the tags too. Screenshot both states.
- **List already loaded.** With the server up, open `/` and expect the list `All notes`. Run `V api-stop --run <id>`, open `Actions for Reading list` and pick `Pin`, which fails and makes the list reload. Expect `V browser expect --role alert --text "Couldn't refresh your notes, so this list may be out of date." --timeout 15000 --run <id>`: the list and the sidebar's tags stay. Run `V api-start --run <id>`, click `Try again`, and `V browser expect-gone --role alert --text "Couldn't refresh" --timeout 15000 --run <id>`.
- **Leaving while down.** See `edit-and-save.md`, "Leave while the server is down": the editor asks before throwing the draft away.
- **Tags only.** Repeat the list while down, but after `api-start` click `Load tags again` instead. The tags and the list both come back.
- **Note while down.** Run `V api-stop --run <id>`, `V browser open /notes/<groceries id> --run <id>` and `V browser expect --role alert --text "Couldn't reach the server to load this note." --timeout 15000 --run <id>`. The alert also holds the heading `Note unavailable`, `Try again` and a link `All notes`. Run `V api-start --run <id>`, click `Try again`, and expect `All changes saved` in the status.

## Gotchas

- After a failed save, autosave stays off until the user retries, so the draft won't save itself once the server is back. That's intended: it stops a dead server being hit on every keystroke.
- Vite answers `/api` with an error while the server is down, and the app treats that the same as a network failure.
- `api-start` waits until the API answers through the proxy, so the retry can follow straight away.
- Always run `api-start` before `cleanup` or the next recipe, or later recipes will fail for the wrong reason.
- The editor's other save failure, `Something went wrong while saving. Your changes are still here.`, only shows when the save itself crashes. A stopped server gives the `Couldn't reach the server` alert instead, so report the generic one as unreachable through user actions.
- A missing note, such as `/notes/does-not-exist`, shows the heading `Note not found`, `This note doesn't exist. It may have been deleted.` and a link `All notes`, with no `Try again`. An unknown address shows the heading `Page not found`, `There's nothing at this address.` and a link `Back to all notes`.
