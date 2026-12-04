# Create a note

From the notes list, a user types a title and chooses Create note. The app creates the note, opens it in the editor, and lists it on the notes page. A blank or too-long title shows an alert under the field instead.

## Sub-features

- `create-save` creates a note and opens it in the editor.
- `create-listed` shows the new note in the list and through the API.
- `create-validation` refuses a blank title and a title over 120 characters.
- `create-in-tag` gives a note made on a tag's list that tag, so it stays in that list.

## How to get to it (user POV)

- On `/`, type in the `New note` field and choose `Create note`.
- On `/`, type in the `New note` field and press Enter.
- On `/?tag=shopping`, do the same: the note gets the tag `shopping`.

## Driving it with verify.mjs

Preconditions:

- Baseline run, seeded. No note is titled `Release checklist`, and no note is pinned, so the list is named `All notes`.

- **Open the list.** Run `V browser open / --run <id>` and `V browser expect --role list --name "All notes" --run <id>`. The seeded notes are listed.
- **Blank title.** Choose `Create note` with the field empty. Run `V browser click --role button --name "Create note" --run <id>` and `V browser expect --role textbox --name "New note" --run <id>`, then check the message with `V browser snapshot --path create-note/blank.aria.yml --run <id>`. The snapshot contains `alert: Give the note a title.` and `V browser url --run <id>` still prints `/`.
- **Too long.** Run `V browser fill --role textbox --name "New note" --value "<121 x characters>" --run <id>` and click `Create note`. The snapshot contains `alert: Keep the title to 120 characters or fewer.`
- **Create.** Run `V browser fill --role textbox --name "New note" --value "Release checklist" --run <id>` and `V browser click --role button --name "Create note" --run <id>`. Then run `V browser expect --role textbox --name "Title" --run <id>` and `V browser value --role textbox --name "Title" --run <id>`, which prints `Release checklist`. `V browser url --run <id>` prints `/notes/<new id>`.
- **Second view.** Run `V api GET /api/notes --run <id> --save create-note/api-list.txt`. The list holds `Release checklist` at version 1 with an empty body.
- **Listed.** Run `V browser open / --run <id>` and `V browser expect --role link --name-has "Release checklist" --run <id>`. It's first in `All notes`, because the list puts the most recently edited note first.
- **Proof.** Run `V browser snapshot --path create-note/list.aria.yml --run <id>` and `V browser screenshot --path create-note/list.png --run <id>`.
- **Create inside a tag.** Run `V browser open "/?tag=shopping" --run <id>`. Fill the textbox `New note` with `Ferry times`, click `Create note`, and expect the editor to open with a `Remove tag shopping` button in its tags. Go back with the breadcrumb link `shopping`, and `Ferry times` is in the list `Notes tagged “shopping”`. The API shows `"tags":["shopping"]` for it.

## Gotchas

- The validation message only shows after a submit. Typing alone doesn't show it.
- Titles are trimmed before they're checked and saved, so `"  a  "` creates `a`.
- The button keeps the name `Create note` while the request runs, with a spinner over its hidden label and `aria-busy="true"`. It stays focused, and a second press does nothing.
- A failed create shows the alert `Couldn't create the note. Check your connection, then try again.` and keeps the typed title. Reach it with `V api-stop` before clicking `Create note`, and run `V api-start` after.
- Pinned notes come before the rest. If any note is pinned, the list splits into `Pinned` and the rest, whose heading `Other notes` is for screen readers only, and a new note lands at the top of the rest.
