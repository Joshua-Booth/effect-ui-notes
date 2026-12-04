# Save conflict

When someone else saves a note while the user is editing it, the user's next save is refused instead of overwriting theirs. The editor shows the saved version (title, text and tags) above the user's draft and lets the user keep their own or use the saved one. Nothing is lost silently either way.

## Sub-features

- `conflict-detect` refuses a stale save and shows the saved version, tags included.
- `conflict-keep-mine` saves the user's draft on top of the other version.
- `conflict-use-saved` replaces the draft with the saved version.
- `conflict-no-lost-update` leaves the other version stored until the user chooses.
- `conflict-leave` asks before leaving while the conflict is open, since the draft can't be saved until the user chooses.

## How to get to it (user POV)

- Edit a note in the browser while another device saves the same note.

## Driving it with verify.mjs

Preconditions:

- Baseline run, seeded. Use `Groceries` at version 2.

- **Open.** Run `V browser open /notes/<groceries id> --run <id>` and `V browser expect --role status --text "All changes saved" --run <id>`.
- **Other device saves.** Run `V api PUT /api/notes/<groceries id> '{"title":"Groceries","body":"Milk, eggs (from my phone)","tags":["shopping","urgent"],"version":2}' --save save-conflict/theirs.txt --run <id>`. It returns 200 at version 3 with the tags `["shopping","urgent"]`. The browser doesn't know yet.
- **User edits.** Run `V browser fill --role textbox --name "Note" --value "Oat milk" --run <id>`, then `V browser expect --role alert --text "This note changed on another device or tab while you were editing." --timeout 15000 --run <id>`. The status reads `Not saved`, `Save` is disabled, and under `The saved version:` the alert quotes `Groceries` and `Milk, eggs (from my phone)`, then lists the saved tags: `V browser text --role list --name "Tags" --run <id>` prints `shopping` and `urgent`, one per line. The draft's own tags are only `shopping`.
- **No lost update.** Run `V api GET /api/notes/<groceries id> --save save-conflict/during.txt --run <id>`. The body is still `Milk, eggs (from my phone)` at version 3.
- **Proof of conflict.** Run `V browser snapshot --path save-conflict/conflict.aria.yml --run <id>` and `V browser screenshot --path save-conflict/conflict.png --run <id>`.
- **Leaving asks.** Run `V browser click --role link --name "Notes" --run <id>` and `V browser expect --role group --name "Your changes aren't saved." --run <id>`. The URL doesn't change and the conflict alert stays. Screenshot `save-conflict/leave-during-conflict.png`, then click `Stay`.
- **Keep mine.** Run `V browser click --role button --name "Keep my version" --run <id>` and expect `All changes saved` in the status. The API shows `Oat milk` with the tags `["shopping"]` at version 4: the draft's tags win, and `urgent`, which the alert showed, goes.
- **Use the saved version.** Repeat the conflict from a fresh open (the other device saves with version 4, then edit), then run `V browser click --role button --name "Use the saved version" --run <id>`. `V browser value --role textbox --name "Note" --run <id>` prints the other device's text, the alert is gone, the status reads `All changes saved`, and the API's version doesn't change.

## Gotchas

- The second client must send the version the browser opened with. Read it with `V api GET` first, because earlier recipes may have moved it.
- The second client must also send `tags`, or the API answers 400 with an empty body. The recipe adds `urgent` so the alert shows a tag the draft doesn't have. Send the note's current tags to leave them alone.
- `Keep my version` saves the whole draft, tags included, so a tag only the other device added goes. The alert lists the saved tags, or says `No tags`, so the user sees that before choosing.
- The conflict only shows when the browser saves, which is 1.5s after the edit plus the request time. Use a long `--timeout`.
- While the conflict alert is up, autosave stops and `Save` is disabled. Only the two buttons move things on. Following a link asks first, because the draft can't be saved; `Leave without saving` leaves the other device's version stored.
- The editor's "This note was deleted" path needs another device to delete the note while this one edits. Do it as a second client with `V api DELETE /api/notes/<id> --run <id>`, then edit in the browser and wait for the save. Deleting in the same browser never reaches it, because the editor stops saving once its own delete starts.
