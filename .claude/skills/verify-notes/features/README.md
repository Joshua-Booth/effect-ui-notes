# Notes verification map

This folder is the maintained source for verifying what a user can do in the notes app. Read this index first, then follow the matching feature file.

## Baseline preconditions

- A run launched with `V launch` and checked with `V doctor --run <id>`, where `V` is `mise exec -- node .claude/skills/verify-notes/scripts/verify.mjs` run from the repo root.
- Seeded with `V seed --run <id>`: `Groceries` (body `Milk, eggs, bread`, tag `shopping`, version 2) and `Reading list` (empty body, no tags, version 1). Neither is pinned.
- Never drive an instance this run didn't start.

## Driving conventions

- Start each recipe from the baseline unless its preconditions say otherwise. Open the page with `V browser open` first, because recipes don't share page state.
- Find elements by role and accessible name. Quote names exactly as written here.
- Some names repeat. While a page loads, the sidebar and the page each show a loading `status`, and `expect --text` passes when either holds the text. In the editor, the sidebar and the breadcrumb each have a link `All notes`, so open `/` or click the header link `Notes` instead of clicking one.
- `V browser open` skips the editor's check before leaving, so it throws away unsaved changes, and a tag typed but not added, without asking. Open a new page only once the status reads `All changes saved`, and prove leaving with link clicks, as in [Edit and save](./edit-and-save.md).
- Wait on states, not time. `expect` with a `--timeout` long enough for the latency: autosave waits 1.5s after the last edit, and each request takes 300–900ms at the default latency.
- After a mutation, check it with a second view through `V api GET`.

## Proof and skip reporting

- Save evidence under the feature's ID, such as `--path create-note/after-create.png`.
- UI proof is a snapshot and a screenshot after the action. Mutation proof adds the API's view of the stored note, with its version.
- Report a path you couldn't reach with the command you ran and the missing precondition.

## Feature entry contract

Each feature file has an H1, one paragraph on what the user sees, then four H2s in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with verify.mjs` (starting with `Preconditions:`), and `Gotchas`.

## Features

- [Create a note](./create-note.md): create from the list, title validation, persistence.
- [Edit and save](./edit-and-save.md): autosave, the Save button, Ctrl+S, persistence with exact version steps, and leaving with unsaved changes: saved first, or asked about.
- [Save conflict](./save-conflict.md): another device saves first, the saved version's title, text and tags, then keep my version or use the saved one, with no lost update.
- [Server unavailable](./server-unavailable.md): the draft survives the API going away, Try again saves it, and the list, sidebar and editor say when they can't load.
- [Offline](./offline.md): the header's offline and back-online notices, the editor holding a draft calmly and saving it on reconnect, and a note opened offline that opens itself once the connection is back.
- [Loading states](./loading-states.md): skeletons, spinners and the save status while requests are slow.
- [Tags and pins](./tags-and-pins.md): adding and removing tags, their limits, the sidebar's counts and filters, pinning from the list and the editor, a failed pin, and the narrow layout.
- [Delete a note](./delete-note.md): delete at once from the editor, back to the list it came from, the toast with Undo, Undo by keyboard, an unsaved draft dropped without asking, and failed deletes and undos.
- [Delete a tag](./delete-tag.md): the question with its count, Cancel and Escape with focus, deleting from every note, the toast with Undo, and failed deletes and undos.
- [Hide the sidebar](./sidebar.md): the header's `Sidebar` button, the column shrinking away, the choice kept across reloads, and the row of tags that stays on a narrow screen.
- [Tag colours](./tag-colours.md): picking a preset colour, or none, from a tagged list's `Tag options` menu, the dot on the sidebar and chips, a failed save, the colour kept through delete and undo, and the API's checks.
- [Themes](./themes.md): dark, more contrast in light and dark, and forced colours, each proved with `matchMedia`, computed styles and screenshots.
