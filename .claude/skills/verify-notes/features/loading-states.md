# Loading states

While a request is slow, every screen shows it in place. The list and editor show skeletons shaped like their content, buttons show a spinner, and the editor's status says `Saving…`. Fast responses show nothing, because skeletons wait 200ms before they appear.

## Sub-features

- `loading-list` shows three note-shaped skeletons and announces `Loading notes…` to screen readers.
- `loading-tags` shows three bars in the sidebar and announces `Loading tags…`.
- `loading-editor` shows an editor-shaped skeleton and announces `Loading note…`.
- `loading-create` shows a spinner over the create button's label, at the button's idle width.
- `loading-save` shows a spinner on the disabled `Save` button and `Saving…` in the status.
- `loading-retry` shows a spinner on a disabled `Try again` while a retry runs.

## How to get to it (user POV)

- Open `/` or a note on a slow connection, create a note, or edit one.

## Driving it with verify.mjs

Preconditions:

- A run started with `V launch --latency 4000`, or switched with `V api-stop` then `V api-start --latency 4000`. Seeded.

- **List skeleton.** Run `V browser open / --run <id>`, `V browser expect --role status --text "Loading notes…" --run <id>`, `V browser wait --ms 400 --run <id>` and `V browser screenshot --path loading-states/list.png --run <id>`. The screenshot shows three card-shaped skeletons under the form and three bars under `Tags` in the sidebar, whose status reads `Loading tags…`.
- **List loaded.** Run `V browser expect --role list --name "All notes" --timeout 15000 --run <id>`, then `V browser expect-gone --role status --run <id>`: both loading statuses are gone.
- **Editor skeleton.** Run `V browser click --role link --name-has "Groceries" --run <id>`, `V browser expect --role status --text "Loading note…" --run <id>`, wait 400ms, and screenshot `loading-states/editor.png`. It shows a toolbar with the link and the pin button, three labelled fields (`Title`, `Note` and `Tags`) and a button, all as skeletons. The sidebar has already loaded.
- **Saving.** Once the editor loads, fill `Note`, then `V browser expect --role status --text "Saving…" --timeout 15000 --run <id>`, then snapshot `loading-states/saving.aria.yml` and screenshot `loading-states/saving.png`. The snapshot shows `button "Save" [disabled]` beside `status: Saving…`, and the screenshot shows a spinner in the button. The button's name stays `Save`.
- **Creating.** On `/`, fill `New note`, click `Create note`, then screenshot the button alone with `V browser screenshot --role button --name "Create note" --path loading-states/creating.png --run <id>`. It shows a spinner where the label was and matches the idle capture's size.
- **Retrying.** Run `V api-stop --run <id>`, `V browser open / --run <id>` and `V browser expect --role alert --text "Couldn't load your notes." --timeout 15000 --run <id>`. Run `V api-start --latency 4000 --run <id>`, click `Try again`, then snapshot `loading-states/retrying.aria.yml` and screenshot `loading-states/retrying.png`. The snapshot shows `button "Try again" [disabled]`, and the screenshot shows its spinner. Then expect the `All notes` list with `--timeout 15000`.

## Gotchas

- Screenshot only after `wait --ms 400`. The skeleton is in the page from the start but transparent for its first 200ms, so an early screenshot looks blank. That's intended: it hides skeletons on fast responses.
- Skeleton shapes are hidden from screen readers, and the loading region is a `status` with `aria-busy`. Prove what a screen reader hears with a snapshot, not a screenshot.
- The sidebar and the page load separately, so two loading statuses are on the page at once. `expect --role status --text` passes when either holds the text.
- With reduced motion, skeletons don't pulse and spinners don't turn. Each still appears.
- Set the latency back with `V api-stop` and `V api-start --latency 600` before running other recipes, or their timeouts will need raising.
