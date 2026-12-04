---
name: verify-notes
description: Launch an isolated copy of the effect-ui-notes web app (Vite UI, Effect HttpApi server, PGlite database) in headless Chromium, drive it the way a user does, and capture proof. Use to prove a UI or API change works end to end, to reproduce a bug in the real app, or before saying a user-facing change is done.
---

# Verify the notes app

The notes app is a browser UI served by Vite, which proxies `/api` to an Effect HttpApi server backed by PGlite. A user only touches the browser: the notes list at `/` (and `/?tag=<tag>`) and the editor at `/notes/<id>`. This skill starts a private copy of all of it, drives it through `scripts/verify.mjs`, and keeps the evidence.

Every command below runs from the repo root. `V` stands for:

```sh
mise exec -- node .claude/skills/verify-notes/scripts/verify.mjs
```

Shell variables don't survive between tool calls, so write the full command each time, with `--run <id>`.

## Launch

```sh
mise exec -- node .claude/skills/verify-notes/scripts/verify.mjs launch
```

- It picks free ports for the API, Vite, the DevTools MCP server and Chromium's debugging port. It never touches `:4000`, `:5173` or `:4774`, which belong to the user's own `pnpm dev`.
- It runs migrations into an empty database in the run's `instance/pglite`, starts a headless Chromium, opens the app and waits for the `Notes` heading. `READY` on the last line means a page has rendered against a migrated database, not just that ports answer.
- The first line prints the run ID. If launch fails after that line, run `cleanup --run <id>` before trying again.
- The API adds about 600ms of fake latency per request, as in `pnpm dev`. `launch --latency 0` turns it off, and `--latency 4000` makes loading states easy to catch.
- Headless Chromium reports a light colour scheme, no contrast preference, no forced colours and full motion. `launch --scheme dark|light --contrast more|no-preference --forced-colors [active|none] --reduced-motion reduce|no-preference` emulates other system settings, and `V browser emulate` changes them mid-run. `--forced-colors` alone means `active`. The run keeps them in `state.json`: Chromium drops emulation whenever a CDP client disconnects, so every command applies them again before it touches the page.
- `click` waits for a button to be enabled, and Playwright counts `aria-disabled="true"` as disabled, so clicking an unavailable `Save` times out. To press it anyway, focus a field in the form and `press --key Enter`.
- Seed two notes, `Groceries` (body `Milk, eggs, bread`, tag `shopping`) and `Reading list` (empty body, no tags), with `V seed --run <id>`. It prints their IDs, and fails loudly if the app refuses a request.

Two runs can go at once, because each has its own ports, database and browser profile. Never drive an instance this run didn't start, and never drive the user's `localhost:5173`.

## Doctor

```sh
mise exec -- node .claude/skills/verify-notes/scripts/verify.mjs doctor --run <id>
```

It's read-only. It checks each process (API, Vite, Chromium) is alive and owns its port, `GET /api/notes` answers 200 with a list through Vite's proxy, the app shell is served, and whether the DevTools MCP server is up. It also prints the media emulation the run applies. It exits 1 on any `FAIL`. Run it first whenever something looks off.

## Drive

Browser actions use Playwright's role queries against the run's Chromium. `--name` matches an accessible name exactly. `--name-has` matches part of it. A `status` has no name, so pass only `--role status` and check its `--text`. While a page loads, the sidebar and the page each have a loading `status`; `expect --text` passes when any element of that role holds the text, but `click`, `text` and `value` need exactly one match.

| Command                                                                | What it does                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `V browser open <path> --run <id>`                                     | Navigate, such as `/` or `/notes/<id>`                                                                                                                                                                                                                                                                                                    |
| `V browser click --role button --name "Create note" --run <id>`        | Click                                                                                                                                                                                                                                                                                                                                     |
| `V browser fill --role textbox --name "Note" --value "..." --run <id>` | Replace a field's value, firing `input`                                                                                                                                                                                                                                                                                                   |
| `V browser type --role textbox --name "Note" --value "..." --run <id>` | Type key by key                                                                                                                                                                                                                                                                                                                           |
| `V browser press --key "Control+s" --run <id>`                         | Press keys on whatever has focus                                                                                                                                                                                                                                                                                                          |
| `V browser expect --role status --text "All changes saved" --run <id>` | Wait for an element, and for its text with `--text`. Fails on timeout (`--timeout`, default 10000ms)                                                                                                                                                                                                                                      |
| `V browser expect-gone --role alert --run <id>`                        | Wait until no matching element is visible. With `--text`, only the ones holding that text count                                                                                                                                                                                                                                           |
| `V browser text` / `value` / `url`                                     | Print an element's text, a field's value, or the URL                                                                                                                                                                                                                                                                                      |
| `V browser wait --ms 400 --run <id>`                                   | Pause, only to let a timed animation finish before a screenshot                                                                                                                                                                                                                                                                           |
| `V browser snapshot --path <file> --run <id>`                          | Save the ARIA tree. Fails if the page has no headings, fields or links                                                                                                                                                                                                                                                                    |
| `V browser screenshot --path <file> --run <id>`                        | Save a full-page PNG. It grows the viewport to the page first, so a sticky bar sits where it ends, not where the window ended. With `--role` (and `--name`), it saves just that element with a 12px margin (`--pad`), which is how to compare one control's states side by side. `--path` is relative to the run's `artifacts/`           |
| `V browser emulate --scheme dark --contrast more --run <id>`           | Change the emulated `--scheme`, `--contrast`, `--forced-colors` or `--reduced-motion`, or `--viewport 390x844` (`none` goes back to the window size), for this and later commands, then print what `matchMedia` reports. Flags left out keep their value                                                                                  |
| `V browser media --run <id> [--save <file>]`                           | Print what `matchMedia` reports for dark, more contrast and forced colours                                                                                                                                                                                                                                                                |
| `V browser style --role main --run <id> [--save <file>]`               | Print computed `color`, `background-color` and top border, or `--props a,b`, in rgb and hex. `backdrop` is the first opaque background behind it. `--descendant <css>` reads a part with no role, such as a skeleton bone                                                                                                                 |
| `V api GET /api/notes/<id> --run <id> [--save <file>]`                 | Call the API as a second client through the same proxy                                                                                                                                                                                                                                                                                    |
| `V api PUT /api/notes/<id> '<json>' --run <id>`                        | Save as another device would. Body: `{"title","body","tags","version"}`. Without `tags` it answers 400. `PUT /api/notes/<id>/pinned` with `{"pinned":true}` pins. `GET /api/tags` lists tags with counts and colours, `PUT /api/tags/<tag>/color` with `{"color":"#16a34a"}` (or `null`) sets one, and `GET /api/notes?tag=<tag>` filters |
| `V browser network --offline` / `--online --run <id>`                  | Drop the connection: the page reports offline and the API stops. `--online` starts the API, then tells the page it's back. See `features/offline.md`                                                                                                                                                                                      |
| `V api-stop --run <id>` / `V api-start --run <id> [--latency <ms>]`    | Take the server away and bring it back, on the same port and data                                                                                                                                                                                                                                                                         |
| `V mcp <tool> '<json>' --run <id> [--save <file>]`                     | Call the DevTools MCP server. `V mcp list --run <id>` lists tools                                                                                                                                                                                                                                                                         |

Handles the app exposes:

- Every page: a header link `Notes` and a `status` after it that's empty while online, reads `You're offline. Changes can't be saved until you reconnect.` while offline, and `You're back online.` for 3 seconds after.
- Every page but an unknown one: a header link `Notes`, then a sidebar `navigation` named `Notes by tag` with a link `All notes`, a heading `Tags` and one link per tag named `<tag>, <n> note(s)`, such as `shopping, 1 note`. A tag with a colour has a dot before its name, which isn't part of the name. The open one has `aria-current="page"`. In the editor, the list the note was opened from has `aria-current="true"` instead, because it isn't the page. ARIA snapshots don't show that, so read it with `V browser style --role navigation --name "Notes by tag" --descendant '[aria-current=page]' --props font-weight`, which prints `600`. If tags fail to load, the sidebar shows `Couldn't load tags.` and a button `Load tags again`. Under 720px wide the sidebar is a strip above the content and the `Tags` heading is hidden.
- Notes list (`/`): heading `Notes`, or `Notes tagged “<tag>”` at `/?tag=<tag>` with a button `Tag options` (⋯) beside it. Its `menu` has a group `Colour` of `menuitemradio`s (`No colour`, `Red`, `Orange`, `Yellow`, `Green`, `Blue`, `Purple`, `Pink`) and a `menuitem` `Delete tag…`, which opens a group `Delete the tag “<tag>”?` with `Delete` and `Cancel` under the heading (no `Tag options` when the list is empty). Go back to every note with the sidebar's `All notes`. The form `New note` has a textbox `New note` and a button `Create note`, which keeps its name and width while it runs, showing a spinner in place of its label. On a tag's list the new note gets that tag. List rows show tags on the second line, after the time, as a colour dot and the name; a tag with no colour gets a grey dot. The notes are in one list named `All notes`, or `Notes tagged “<tag>”` when filtered. Pinned notes come first: the first pinned item holds a heading `Pinned` and the first other item a heading `Other notes`, visually hidden; with nothing pinned there are no headings. If a reload fails after the list has loaded, the list stays and an alert above it reads `Couldn't refresh your notes, so this list may be out of date.` with `Try again`. Each note is a link whose name starts with its title, so use `--name-has "<title>"`. Under the title it shows when it was edited, `Just now`, `5m ago`, `2h ago`, `yesterday`, `3d ago`, then a date such as `Nov 20` (with the year if it isn't this one), refreshed every minute, then the start of the note's text. Screen readers get the long form, such as `Edited 5 minutes ago`, from a visually hidden span, so `--text "Edited 5 minutes ago"` still finds it. Tags sit at the end of the title line, so every row is the same height: at most two, cut short with `…` when long, then `+<n> more`. The edited time is bold in its first hour, plain until a week has passed, then grey. Each note has a button `Actions for <title>` that opens a `menu` with the `menuitem`s `Pin` (or `Unpin` when pinned) and `Delete`. Both act at once: the note moves or goes before the server answers. Delete shows the `Deleted “<title>”.` toast with `Undo`, and focus moves to the next note's link. A failure shows a toast instead of an inline alert. The empty states read `No notes yet. Give your first one a title above.` and `No notes are tagged “<tag>”.`
- Editor (`/notes/<id>`, or `/notes/<id>?tag=<tag>` when opened from a tagged list): a `navigation` named `Breadcrumb` with a link `All notes`, a link `<tag>` when opened from a tag, and the note's saved title with `aria-current="page"`, a button `Pin <title>` and a button `Delete <title>`, which deletes at once, above the form `Edit note`, which has the textboxes `Title` and `Note`, and a combobox `Tags` (placeholder `Add a tag`) holding a button `Remove tag <tag>` per tag. Typing in it (not a click) opens a `listbox` named `Tag suggestions` of `option`s under the text: the matching tags the note doesn't have, then `Create “<text>”`. Adding a tag closes it. At the bottom, a button `Save`, which keeps that name and shows a spinner while saving, and a `status` that reads `All changes saved`, `Unsaved changes`, `Saving…`, `Not saved`, `Offline. Saves when you're back online.` or `Tag not added yet`. The header has a `status` too, so scope the editor's with `--role form --name "Edit note" --text …`. Leaving with changes that can't be saved shows a group named `Your changes aren't saved.` (or `The tag you typed hasn't been added.`) with `Stay` and `Leave without saving`, and moves focus to it. Problems appear in an `alert`. The sidebar has a link `All notes` too, so clicking `--name "All notes"` fails here; open `/` instead.
- Icon-only buttons (each row's ⋯ `Actions for <title>`, `Tag options`, and the editor's `Pin <title>` and `Delete <title>`) show a tooltip below them about 600ms after the pointer rests on them, or at once on keyboard focus: `Actions`, `Tag options`, `Pin`, `Delete`. A tooltip is `aria-hidden` text in a popover, so role queries can't see it. Find it with a Playwright script, `page.getByText("Actions", { exact: true })` filtered to the visible one, as each row keeps a hidden one.
- After a delete, a toast at the bottom left is a `dialog` named by its text, `Deleted “<title>”.` or `Deleted the tag “<tag>”.`, with buttons `Undo` and `Dismiss`. A note's toast shows as soon as Delete is pressed, a tag's once the server has answered. Each closes 8 seconds after the delete has gone through. F6 moves focus into it.
- The tab title is `<note title> · Notes` in the editor, `All notes · Notes` on the list and `Tagged <tag> · Notes` when filtered. A note that can't load names its heading, such as `Note not found · Notes` or `You're offline · Notes`, and an unknown address is `Page not found · Notes`.
- A missing note shows the heading `Note not found` and a link `All notes`. A note opened offline shows the heading `You're offline` and `This note will open when you're back online.`, with no `Try again`. Unknown paths show the heading `Page not found`, `There's nothing at this address.` and a link `Back to all notes`.
- `?locale=en-XA` on any page accents and pads every UI string, such as `[Ñöţéš··]` for `Notes`, so `--name` values change with it.

To read a component's state, find its instance and ask for it:

```sh
mise exec -- node .claude/skills/verify-notes/scripts/verify.mjs mcp find_instances '{"selector":"form[aria-label=\"Edit note\"]"}' --run <id>
mise exec -- node .claude/skills/verify-notes/scripts/verify.mjs mcp get_state '{"instance":2}' --run <id> --save <feature>/editor-state.json
```

`get_state` returns the editor's Model: `saving`, `problem`, `edits`, `tags`, `tagInput`, and `base.version`, the version the next save will claim. `get_chain` explains why a message happened. If `list_sessions` shows several connected sessions after a reload, pass the newest one's `session`.

## Evidence

Paths given to `--path` and `--save` are relative to `.verify/runs/<id>/artifacts/`. Put each feature's files in a folder named after its feature ID, such as `create-note/list.png`.

- Use the real user path: browser clicks and typing, and the public `/api` for a second client. Never call update functions, dispatch messages through MCP, or write to the database to make a check pass. `mcp get_state` is for reading only.
- Capture the action and the state it produced: a snapshot or screenshot after each step that matters, not only the final screen.
- Prove side effects with a second view. After a save, `V api GET /api/notes/<id>` must show the new body and a version exactly one higher. After a create, the note must be in `GET /api/notes` and in the list after a fresh `browser open /`.
- Guard against vacuous passes. `expect-gone` or "no alert" proves nothing unless an `expect` in the same run proved the page rendered. A snapshot of an empty page fails on purpose.
- Themes: prove a switch with `browser media` from a later command than the one that set it, then compare `browser style` values with `src/shared/ui/tokens.stylex.ts` and take a screenshot.
- Liveness: every save attempt must settle. The status ends at `All changes saved` or `Not saved`, never stuck on `Saving…`. `get_state` showing `"saving":false` afterwards is proof.
- Ordering: the server accepts a save only for the version it holds, so versions go up by exactly one per accepted save and a stale save returns 409 without changing the stored note. Record versions before and after.
- Report anything you couldn't reach with the command you tried and the precondition that was missing. Never report an entry point as verified through a different one.

## Cleanup

```sh
mise exec -- node .claude/skills/verify-notes/scripts/verify.mjs cleanup --run <id>
```

It stops only the API, Vite and Chromium process groups this run started, and deletes `instance/` (database and browser profile). It keeps `artifacts/`, including `logs/api.log` and `logs/web.log`, and lists what's there. Run it after every run, failed ones too. Never kill by process name: the user's `pnpm dev` runs the same programs.

Old runs' evidence piles up in `.verify/runs/`. Once you've reported a run, run `verify.mjs prune` to delete all but the newest 5 (`--keep <n>` for another count). It skips any run with a process still alive.

## Helpers

`scripts/verify.mjs` is the only helper. Run it with no command for usage. It keeps each run's ports, process IDs and folders in `.verify/runs/<id>/state.json`.

A run's API doesn't restart when server code changes. Run `api-stop`, then `api-start`.

## Feature map

`features/README.md` lists the user-facing features, each with a recipe and the end state that proves it. Read it before driving, and update it when a feature changes.
