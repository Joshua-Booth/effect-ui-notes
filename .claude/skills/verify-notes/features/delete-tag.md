# Delete a tag

On a tagged list, the header's `Tag options` menu (⋯) ends with a red `menuitem` `Delete tag…`. It asks first, in a panel under the heading that says how many notes have the tag and that they won't be deleted. A tagged list with no notes has no `Tag options`. Confirming opens all notes at once, with the tag already gone from the sidebar and the cards, then takes the tag off every note that has it and shows a toast, `Deleted the tag “<tag>”.`, with `Undo`, which puts the tag back on those notes.

## Sub-features

- `tag-confirm` asks `Delete the tag “<tag>”?` with `<n> note(s) have this tag. The note(s) won't be deleted.`, and moves focus to the question.
- `tag-cancel` closes the question with `Cancel` or Escape and puts focus back on `Tag options`.
- `tag-delete` opens `/` at once without the tag on the sidebar or the cards, then takes the tag off every note, one version higher each.
- `tag-toast` says `Deleted the tag “<tag>”.` in a toast with `Undo` that stays 8 seconds.
- `undo-tag` puts the tag back on each note it came off, one version higher again, refreshes the list and sidebar, and closes the toast.
- `tag-delete-failed` still opens `/` when the server can't be reached, then shows the error toast `Couldn't delete the tag “<tag>”. Try again.`, and the tag comes back.
- `undo-tag-failed` keeps the toast up with `Couldn't put the tag back. Try again.` and `Undo`.

## How to get to it (user POV)

- Choose a tag in the sidebar, or open `/?tag=<tag>`, then choose ⋯ beside the heading and `Delete tag…`. Confirm with the red `Delete` in the panel.
- Choose `Undo` in the toast at the bottom left before it goes.

## Driving it with verify.mjs

Preconditions:

- Baseline run, seeded. Give `Reading list` the tag too, so the count is plural: `V api PUT /api/notes/<reading list id> '{"title":"Reading list","body":"","tags":["books","shopping"],"version":1}' --run <id>`. Save `V api GET /api/notes --save delete-tag/api-before.txt --run <id>` for the versions.

- **Ask.** Run `V browser open "/?tag=shopping" --run <id>` and `V browser expect --role link --name "shopping, 2 notes" --run <id>`. Focus `--role button --name "Tag options"`, press `Enter` and click `--role menuitem --name "Delete tag…"`, then `V browser expect --role group --name "Delete the tag “shopping”?" --run <id>` and `V browser expect --role paragraph --text "2 notes have this tag. The notes won't be deleted." --run <id>`. Snapshot `delete-tag/confirm.aria.yml` and screenshot `delete-tag/confirm.png`.
- **Cancel by keyboard.** Press `Escape`: the group goes, which proves focus was in it. Press `Enter`: the menu opens, which proves focus went back to `Tag options`. Press `Escape` to close it.
- **Delete.** Click `--role button --name "Delete"` (the panel's), then `V browser expect --role dialog --name "Deleted the tag “shopping”." --timeout 15000 --run <id>`. The URL is `/`, the sidebar has no `shopping`, and `V api GET /api/notes --run <id>` shows neither note with `shopping`, each one version higher, with `books` left on `Reading list`.
- **Undo.** Within 8 seconds, click `Undo`, then `V browser expect --role link --name "shopping, 2 notes" --timeout 15000 --run <id>` and `V browser expect-gone --role dialog --name "Deleted the tag “shopping”." --run <id>`. The URL stays `/`. The API shows `shopping` back on both notes, in sorted order, one version higher again.
- **Server down.** Open `/?tag=shopping`, run `V api-stop --run <id>`, then choose `Delete tag…` from the menu, then the panel's `Delete`. The URL is `/` at once. Expect `--role dialog --name "Couldn't delete the tag “shopping”. Try again."`. Screenshot `delete-tag/delete-failed.png`. Run `V api-start --run <id>`: the API still has the tag on both notes.
- **Undo fails.** With the toast up, run `V api-stop --run <id>` and click `Undo`. `V browser text --role dialog --name "Deleted the tag “shopping”." --run <id>` prints `Couldn't put the tag back. Try again.` and `Undo`. Run `V api-start --run <id>`, click `Undo` again, and expect `shopping, 2 notes`.

## Gotchas

- The menu item is `Delete tag…` and the panel's button is `Delete`, so `--role button --name "Delete"` finds only the panel's.
- A failed delete still reloads the notes and tags, so with the server down the list also shows `Couldn't refresh your notes, so this list may be out of date.`, as a failed pin does.
- The toast closes 8 seconds after it shows. Run the delete and the Undo click in one go.
- Undo puts the tag back only on notes that still exist, still lack it and have room for it (fewer than 10 tags). A note deleted or retagged in between is left alone.
- Deleting a tag that no note has any more, such as from a stale tab, opens `/` without a toast, because there's nothing to undo.
- The header is the heading and the ⋯ button on one row at every width. A long tag name wraps the heading, and the button stays level with its first line.
