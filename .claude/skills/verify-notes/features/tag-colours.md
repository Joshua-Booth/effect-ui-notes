# Tag colours

On a tagged list, the header's `Tag options` button (⋯) opens a menu. Its first group, `Colour`, lists `No colour` and seven presets (`Red`, `Orange`, `Yellow`, `Green`, `Blue`, `Purple`, `Pink`) as `menuitemradio`s, each with its dot, and a tick on the one the tag has. Picking one closes the menu and saves it, and the new colour shows at once on the tag's sidebar link, its list labels and its chips, before the server answers. The colour never fills a chip. It's an 8px dot before the tag's name, with a thin ring so white shows on light themes and black on dark ones, and a solid outline in forced colours. Screen readers hear only the name.

## Sub-features

- `color-set` saves the chosen colour with `PUT /api/tags/<tag>/color`, and the dot shows it before the server answers. The picked item is `aria-checked="true"` the next time the menu opens.
- `color-shown` puts a dot before the name on the sidebar link and on the tag's chips. In the sidebar column, an uncoloured tag keeps the dot's space once any tag has a colour, so the names line up. Accessible names don't change: the link is still `shopping, 1 note`.
- `color-remove` clears the colour with `No colour`.
- `color-failed` shows an error toast, `Couldn't save the tag colour. Try again.`, when the server can't be reached, and the dot goes back to the saved colour.
- `color-kept` keeps the colour through `Delete tag` and `Undo`, because the colour belongs to the tag's name. A new tag with that name gets it too.
- `color-api` accepts `#rrggbb` in either case and stores it in lowercase. Anything else answers 400.

## How to get to it (user POV)

- Choose a tag in the sidebar, or open `/?tag=<tag>`, then choose ⋯ (`Tag options`) beside the heading and pick a colour.
- Pick `No colour` to remove it.

## Driving it with verify.mjs

Preconditions:

- Baseline run, seeded. `V api GET /api/tags --run <id>` shows `{"name":"shopping","count":1,"color":null}`.

- **Set.** Run `V browser open "/?tag=shopping" --run <id>` and `V browser expect --role link --name "shopping, 1 note" --run <id>`. Focus `--role button --name "Tag options"` and press `Enter` (see Gotchas), then screenshot `tag-colours/menu.png`. Click `--role menuitemradio --name "Green"`. `V api GET /api/tags --run <id>` shows `"color":"#30a46c"` for `shopping`. Open the menu again: `Green` has `aria-checked="true"`. Snapshot `tag-colours/set.aria.yml` and screenshot `tag-colours/set.png`.
- **Dot.** `V browser style --role link --name "shopping, 1 note" --descendant '[style]' --props background-color --run <id>` prints `rgb(48, 164, 108)`. An uncoloured tag's link has no `[style]` element.
- **Remove.** Open the menu and click `--role menuitemradio --name "No colour"`. The API shows `"color":null`.
- **API.** `V api PUT /api/tags/shopping/color '{"color":"#2563EB"}' --run <id>` answers 200 with `{"name":"shopping","color":"#2563eb"}`. `'{"color":"red"}'` and `'{"color":"#abc"}'` answer 400 with `Expected a colour written as #rrggbb`. `'{"color":null}'` clears it.
- **Server down.** With a colour set, run `V api-stop --run <id>`, then pick `Purple`. Expect the toast `Couldn't save the tag colour. Try again.`, and the sidebar dot goes back to the saved colour. Screenshot `tag-colours/failed.png`. Run `V api-start --run <id>` and pick `Purple` again: it saves.
- **Kept through delete.** With a colour set, follow [Delete a tag](./delete-tag.md) to delete `shopping` and choose `Undo`. `V api GET /api/tags --run <id>` shows the same colour.
- **Themes.** Give one tag `#ffffff` and another `#000000` over the API. Screenshot the sidebar in light and with `V browser emulate --scheme dark --run <id>`: each dot keeps a ring. With `--forced-colors active`, the `style` command above with `--props border-top-width,border-top-style` prints `1px` and `solid`. A colour set over the API that isn't a preset still shows; no item in the menu is ticked.
- **Dot alignment.** The dot sits inline in the name's span with `vertical-align: middle`, so its centre is half the x-height above the baseline. Measured against a zero-size `vertical-align: middle` probe in the same span, the two centres match to within 0.5px.

## Gotchas

- Open the menu from the keyboard (focus the trigger, press `Enter`), then click items. The kit's Menu ignores the pointer for its first two frames.
- Saves queue in order. The last colour chosen is the one shown and kept.
- The API takes a colour for a tag no note has, but `GET /api/tags` lists only tags on notes, so it shows once a note has the tag.
