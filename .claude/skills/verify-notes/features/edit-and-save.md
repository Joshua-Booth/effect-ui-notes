# Edit and save

In the editor a user changes the title or text. The note saves itself 1.5 seconds after the last change, and the Save button or Ctrl+S (Cmd+S on a Mac) saves at once. A bar at the bottom of the editor holds the Save button and a status that tells them where things stand. Leaving the editor with unsaved changes saves them first, and asks only when they can't be saved.

## Sub-features

- `save-auto` saves 1.5s after the last edit.
- `save-button` saves from the `Save` button.
- `save-keyboard` saves with Ctrl+S or Cmd+S in the note field.
- `save-persisted` shows the saved text after a reload and through the API, one version higher per save. Tag changes save the same way: see [Tags and pins](./tags-and-pins.md).
- `save-title-validation` blocks saving while the title is blank.
- `leave-saves-first` follows a link away from unsaved changes only after saving them, or after a save already running finishes.
- `leave-prompt` asks instead when the changes can't be saved: a blank or too-long title, an open conflict, a deleted note, a save that fails on the way out, or a tag typed but not added. `Stay` keeps the draft, `Leave without saving` goes.
- `leave-keyboard` moves focus to the question, so Tab reaches its buttons.

## How to get to it (user POV)

- Choose a note on `/`, or open `/notes/<id>` directly.
- Type in `Title` or `Note`, then wait, choose `Save`, or press Ctrl+S.
- Type, then follow any link away: `All notes` in the breadcrumb or sidebar, a tag in the sidebar, or the `Notes` header link.

## Driving it with verify.mjs

Preconditions:

- Baseline run, seeded. `Groceries` is at version 2. Get its ID from `V seed` or `V api GET /api/notes --run <id>`.

- **Open.** Run `V browser open /notes/<groceries id> --run <id>` and `V browser expect --role status --text "All changes saved" --run <id>`.
- **Edit.** Run `V browser fill --role textbox --name "Note" --value "Milk, eggs, bread, coffee" --run <id>`. Then `V browser expect --role status --text "Unsaved changes" --run <id>`.
- **Autosave.** Wait for the save without touching anything: `V browser expect --role status --text "All changes saved" --timeout 15000 --run <id>`. On the way it passes through `Saving…`.
- **Second view.** Run `V api GET /api/notes/<groceries id> --save edit-and-save/after-autosave.txt --run <id>`. The body is `Milk, eggs, bread, coffee` at version 3.
- **Save button.** Fill `Note` again, then run `V browser click --role button --name "Save" --run <id>` before 1.5s pass, and expect `All changes saved`. The API shows version 4.
- **Keyboard.** Fill `Note` again, run `V browser click --role textbox --name "Note" --run <id>` and `V browser press --key "Control+s" --run <id>`, and expect `All changes saved`. The API shows version 5.
- **Reload.** Run `V browser open /notes/<groceries id> --run <id>` and `V browser value --role textbox --name "Note" --run <id>`. It prints the last saved text.
- **Settled.** Run `V mcp find_instances '{"selector":"form[aria-label=\"Edit note\"]"}' --run <id>`, then `V mcp get_state '{"instance":<n>}' --save edit-and-save/state.json --run <id>`. The Model shows `"saving":false`, `"problem":null`, `"edits":0`, and `base.version` equal to the API's version.
- **Blank title.** Fill `Title` with an empty value. The snapshot shows `alert: Give the note a title.` and `button "Save" [disabled]`, the status stays `Unsaved changes` after `V browser wait --ms 3000 --run <id>`, and the API's version doesn't change. Fill `Title` with `Groceries` again and the status goes back to `All changes saved`.
- **Proof.** Run `V browser snapshot --path edit-and-save/editor.aria.yml --run <id>` and `V browser screenshot --path edit-and-save/editor.png --run <id>`.
- **Leave saves first.** Restart the API slow with `V api-stop --run <id>` and `V api-start --latency 3000 --run <id>`, open the note and expect `All changes saved`. Fill `Note`, then at once run `V browser click --role link --name "shopping, 1 note" --run <id>`. `V browser url --run <id>` still shows the note and the status reads `Saving…`: snapshot `edit-and-save/leave-saving.aria.yml`. Then `V browser expect --role heading --name "Notes tagged “shopping”" --timeout 20000 --run <id>`, and the API shows the new body exactly one version higher. At the default latency, click `--name "Notes"` (the header link) instead and expect the heading `Notes`; the save lands before autosave's 1.5s would have.
- **Leave asks when it can't save.** Restart the API at `--latency 600`, open the note, fill `Title` with an empty value and click `Notes`. Run `V browser expect --role group --name "Your changes aren't saved." --run <id>`: it goes on `If you leave now, you'll lose them.` with the buttons `Stay` and `Leave without saving`, and the URL doesn't change. Screenshot `edit-and-save/leave-prompt.png`. `Stay` hides it and keeps the draft. Fill `Title` with `Groceries` again and the status goes back to `All changes saved`.
- **Leave while the server is down.** Open the note, run `V api-stop --run <id>`, fill `Note` and expect `Not saved` (autosave failed). Leave by keyboard: click `Title`, press `Shift+Tab` three times (past `Try again` and `Pin Groceries`) and `Enter` on the breadcrumb's `All notes`. The question appears above `Couldn't reach the server.`, and it has focus: `V browser style --role main --descendant '[role=group][tabindex="-1"]' --props outline-style --run <id>` prints `solid`. Press `Tab` twice to reach `Leave without saving` and `Enter`: the URL ends in `/`. After `V api-start --run <id>`, the API's version and body haven't changed. Pressing `Enter` on `Stay` instead keeps the draft, and the next `Tab` lands on `Title` (its `outline-style` is `solid`).

## Gotchas

- Each edit restarts the 1.5s autosave timer, so typing slowly key by key with `type` may never pause long enough. Use `fill`, or wait after typing.
- The Save button is disabled when nothing changed. A click on it then does nothing, which isn't a failure.
- The button always reads `Save`. While a save runs it's disabled with a spinner, and only the status says `Saving…`, so check the status, not the button.
- Versions must rise by exactly one per accepted save. A jump of two means a save fired twice; no change means the save never reached the server.
- `Control+s` works in headless Chromium on every OS. The app also accepts Meta+S.
- `V browser open` doesn't go through the leave check. Playwright's navigation skips both the app's block and the browser's unload warning, so `open` with unsaved changes silently throws the draft away. Prove leaving with clicks or key presses on links. The sidebar's and the breadcrumb's links share the name `All notes`, so click the header link `Notes` or a sidebar tag, or reach the toolbar link with `Shift+Tab`.
- With a problem alert showing, its button sits between `Pin <title>` and `Title` in the tab order, so count one more `Shift+Tab`.
- Typing, Save, Ctrl+S, `Try again` or a conflict button while the question is up counts as `Stay`: the question goes and the app won't leave on its own. Follow the link again to retry, which also retries a save that failed because the server was down.
- The browser's own warning on reload or closing the tab, which the app asks for while changes are unsaved, can't be checked through verify.mjs.
