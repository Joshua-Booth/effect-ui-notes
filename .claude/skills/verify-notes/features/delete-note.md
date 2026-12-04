# Delete a note

In the editor a trash button beside the pin deletes the note at once, with no question first. The app goes back to the list the note was opened from straight away, without waiting for the server, and the note is already gone from it. At the same moment a toast at the bottom left says `Deleted “<title>”.`, with an `Undo` button and a `Dismiss` button. It stays while the server is still deleting, and its 8 seconds start once the delete has gone through and the list has reloaded. Undo brings the note back as it was last saved, and the user stays on the list, where the note reappears.

## Sub-features

- `delete-now` deletes on the first click and opens the list the note came from at once, without the note in it: `/`, or `/?tag=<tag>` when opened from a tag. The list leaves the note out even when it loads while the delete is still running, such as after opening the note from a link.
- `delete-tooltip` names the trash button `Delete` in a tooltip below it. Coming from the pin button's tooltip, it shows without the usual delay.
- `delete-toast` says `Deleted “<title>”.` as soon as Delete is pressed. It stays until the delete has gone through, then 8 seconds more, longer while the pointer is over it or focus is in it, and survives the route change.
- `undo-early` works before the delete has gone through: `Undo` shows its spinner, and the note comes back once the delete lands.
- `undo-note` brings the note back with its saved title, text, tags, pin and version, refreshes the list and the sidebar's counts, and closes the toast.
- `undo-keyboard` reaches `Undo` from the keyboard: F6 moves focus into the toasts, then Tab goes to the toast, `Undo` and `Dismiss`. `Dismiss` shows a tooltip reading `Dismiss` on hover and on keyboard focus, like every icon-only button.
- `delete-draft` deletes a note with unsaved changes without asking and without saving them. Undo brings back the last saved copy.
- `delete-failed` still goes back to the list when the server can't be reached. The same toast then changes in place to `Couldn't delete “<title>”. Try again.`, with no `Undo`, and the note is back in the list. If the toast was dismissed first, the error shows anyway.
- `undo-failed` keeps the toast up when the note can't be brought back, with `Couldn't bring the note back. Try again.` under the title and `Undo` still there to try again.

## How to get to it (user POV)

- Open a note, from `/` or from a tagged list, and choose the trash button `Delete <title>` at the top right, beside the pin.
- Choose `Undo` in the toast at the bottom left before it goes, or press F6, Tab, Tab and Enter.

## Driving it with verify.mjs

Preconditions:

- Baseline run, seeded. Get the `Groceries` ID from `V seed`. Record its version with `V api GET /api/notes/<groceries id> --run <id>`.

- **Open from a tag.** Run `V browser open "/notes/<groceries id>?tag=shopping" --run <id>` and `V browser expect --role status --text "All changes saved" --run <id>`.
- **Delete.** Run `V browser click --role button --name "Delete Groceries" --run <id>`, then `V browser expect --role dialog --name "Deleted “Groceries”." --timeout 15000 --run <id>`. `V browser url --run <id>` ends in `/?tag=shopping`, and `V browser expect --role paragraph --text "No notes are tagged “shopping”." --run <id>` passes. Screenshot `delete-note/toast.png` at once. `V api GET /api/notes/<groceries id> --run <id>` answers 404 `NoteNotFound`, `GET /api/notes` leaves it out and `GET /api/tags` has no `shopping`.
- **Undo.** Within 8 seconds of the toast, run `V browser click --role button --name "Undo" --run <id>`. Then `V browser expect --role link --name-has "Groceries" --timeout 15000 --run <id>`, `V browser expect-gone --role dialog --name "Deleted “Groceries”." --run <id>` and `V browser expect --role link --name "shopping, 1 note" --run <id>`. The URL is still `/?tag=shopping`. The API shows the note with the same body, tags and version as before, and the same `updatedAt`.
- **Undo by keyboard.** Delete again from the editor, expect the dialog, then press `F6`, `Tab`, `Tab` with `V browser press --key <key> --run <id>`. Screenshot `delete-note/keyboard-undo-focus.png`: `Undo` has the focus ring. Press `Enter` and expect the `Groceries` link back.
- **With unsaved changes.** Open the editor, run `V browser type --role textbox --name "Note" --value " and oat milk" --run <id>`, expect `Unsaved changes`, then at once click `Delete Groceries`. Expect the dialog. The URL is `/`, `V browser expect-gone --role group --name "Your changes aren't saved." --run <id>` passes, and the API answers 404. Click `Undo`: the API shows the body without ` and oat milk`, at the version from before.
- **Server down.** Open the editor, expect `All changes saved`, run `V api-stop --run <id>` and click `Delete Groceries`. The URL is the list's at once. Expect `--role dialog --name "Couldn't delete “Groceries”. Try again."` and the `Groceries` link back in the list. Screenshot `delete-note/delete-failed.png`. Run `V api-start --run <id>`: the API still has the note.
- **Undo fails.** With the server up, delete, expect the dialog, then `V api-stop --run <id>` and click `Undo`. `V browser text --role dialog --name "Deleted “Groceries”." --run <id>` prints `Couldn't bring the note back. Try again.` and `Undo`, and still does after `V browser wait --ms 9000 --run <id>`, because a failed undo keeps the toast up. Screenshot `delete-note/undo-failed.png`. Run `V api-start --run <id>`, click `Undo` again, and expect the `Groceries` link back and the dialog gone.

## Gotchas

- The toast closes 8 seconds after the delete has gone through, which with the default latency is about a second after it shows. Each `V` command takes a fraction of a second, but reading a screenshot between commands takes longer than that, so run the delete, the screenshot and the Undo click in one go, and look at the evidence afterwards. If the toast went, bring the note back with `V api POST /api/notes/<id>/restore '{}' --run <id>`, the same call Undo makes.
- Restoring a note that isn't deleted answers 200 with the note, and an unknown ID answers 404 `NoteNotFound`.
- Under about 420px wide, the Effect UI DevTools badge in the bottom right corner covers the toast's `Undo`, and a click times out with "iframe intercepts pointer events". It's there only in development. Use F6, Tab, Tab and Enter instead.
- A deleted note is hidden, not erased: it keeps its row with `deleted_at` set. Every read, save and pin treats it as missing.
- The App runs deletes, not the page that asked, so a delete keeps going and its toast stays after the user opens another note. To press `Undo` before the delete lands, run with `--latency 4000` and click it straight after `Delete Groceries`.
- Restoring a note that isn't deleted yet answers 200, so a restore that reached the server before its delete would leave the note deleted. `Undo` waits for the delete for this reason.
