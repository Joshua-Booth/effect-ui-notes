# Themes

The app has no theme switch of its own. It follows the system: dark when the system is dark, thicker borders and stronger colours when the system asks for more contrast, and system colours when forced colours are on. Every screen changes together, because all colours come from the tokens in `src/shared/ui/tokens.stylex.ts`. Skeleton loaders switch to `GrayText` under forced colours so they stay visible.

## Sub-features

- `theme-dark` uses the dark colours.
- `theme-dark-more-contrast` uses the dark more-contrast colours and 2px control borders.
- `theme-light-more-contrast` uses the light more-contrast colours and 2px control borders.
- `theme-forced-colors` lets the browser's system colours replace the app's, and draws skeletons in `GrayText`.
- `theme-switch` changes theme mid-run with `browser emulate`, then goes back to light.

## How to get to it (user POV)

- Dark: turn on dark mode in the operating system (macOS: System Settings > Appearance > Dark).
- More contrast: turn on Increase contrast (macOS: System Settings > Accessibility > Display). Chrome reports it as `prefers-contrast: more`.
- Forced colours: turn on a contrast theme in Windows (Settings > Accessibility > Contrast themes). macOS has no forced colours mode.
- The open app follows each change straight away.

## Driving it with verify.mjs

Preconditions:

- A run started with `V launch --scheme dark`, which prints `media --scheme dark`, or switched with `V browser emulate --scheme dark --run <id>`. Checked with `V doctor --run <id>` and seeded. No note is pinned, so the list is named `All notes`.

Work through the themes in the order of this table, which lists what each must show, from `src/shared/ui/tokens.stylex.ts`. The page is `backdrop` and the text is `color` from `V browser style --role main`. The field is the `New note` textbox on `/`, and its focus ring is read after clicking it.

| Theme (folder)        | `browser emulate` flags                                        | Page             | Text                 | Field border  | Focus ring                         |
| --------------------- | -------------------------------------------------------------- | ---------------- | -------------------- | ------------- | ---------------------------------- |
| `dark`                | none: `launch --scheme dark` set it                            | `#0a0a0a`        | `#fafafa`            | 1px `#71717a` | 2px `#60a5fa`                      |
| `dark-more-contrast`  | `--contrast more`                                              | `#000000`        | `#ffffff`            | 2px `#d4d4d8` | 3px `#93c5fd`                      |
| `light-more-contrast` | `--scheme light`                                               | `#ffffff`        | `#000000`            | 2px `#0a0a0a` | 3px `#1d4ed8`                      |
| `forced-colors`       | `--scheme dark --contrast no-preference --forced-colors`       | `#000000` Canvas | `#ffffff` CanvasText | 1px `#ffffff` | 2px `#1aebff` Highlight, alpha 0.8 |
| `light`               | `--scheme light --contrast no-preference --forced-colors none` | `#ffffff`        | `#0a0a0a`            | 1px `#71717a` | 2px `#2563eb`                      |

For each theme, run these steps and save every file in its folder under `themes/`, such as `themes/dark/list.png`:

- **Switch.** Skip for dark, which launch set. Otherwise run `V browser emulate <flags> --run <id>`. It prints what `matchMedia` reports after the switch.
- **Media, from a later command.** Run `V browser media --save themes/<theme>/media.txt --run <id>`. Each query reads `true` or `false` to match the flags.
- **List.** Run `V browser open / --run <id>` and `V browser expect --role list --name "All notes" --run <id>`, so the page has rendered before anything is read.
- **Page and text.** Run `V browser style --role main --save themes/<theme>/page.txt --run <id>`. Compare `backdrop` and `color` with the table.
- **Field.** Run `V browser style --role textbox --name "New note" --save themes/<theme>/field.txt --run <id>`. Compare `border-top-width` and `border-top-color`.
- **Focus ring.** Run `V browser click --role textbox --name "New note" --run <id>` and `V browser style --role textbox --name "New note" --props outline-style,outline-width,outline-color --save themes/<theme>/focus.txt --run <id>`. `outline-style` is `solid`.
- **Screenshots.** Run `V browser screenshot --path themes/<theme>/list.png --run <id>`. Then `V browser click --role link --name-has "Groceries" --run <id>`, `V browser expect --role status --text "All changes saved" --run <id>` and `V browser screenshot --path themes/<theme>/editor.png --run <id>`. Every label, field edge, button and the status stand out against the page in the theme's colours.

Then, while forced colours are on:

- **Skeleton.** Run `V api-stop --run <id>` and `V api-start --latency 4000 --run <id>`. Then `V browser open / --run <id>`, `V browser expect --role status --text "Loading notes…" --run <id>` and `V browser wait --ms 400 --run <id>`.
- **Bone colour.** Run `V browser style --role status --descendant "[aria-hidden=true] span" --props background-color,forced-color-adjust --save themes/forced-colors/skeleton.txt --run <id>`. It prints `#3ff23f`, `GrayText` in Chromium's dark forced palette, and `forced-color-adjust none`. The page has two loading statuses, so this reads the first bone, which is the sidebar's. The list's bones use the same rule. Run `V browser screenshot --path themes/forced-colors/loading.png --run <id>`: three cards of green bars, and three green bars in the sidebar.
- **Latency back.** Run `V api-stop --run <id>` and `V api-start --latency 600 --run <id>` before the last theme.

## Gotchas

- Chromium drops media emulation as soon as a CDP client disconnects, and each `verify.mjs` command is its own client. Every command puts the run's emulation back from `state.json` before it acts, so between commands the page runs on headless defaults. Read themes only through `verify.mjs` commands: any other CDP client sees the defaults.
- Chromium launch flags don't work here. `--force-dark-mode`, `--force-high-contrast` and `--blink-settings=preferredColorScheme=0` change nothing in this headless Chromium, which is why the skill emulates media over CDP.
- `browser emulate` changes only the flags given and keeps the rest. Going back to light needs all three: `--scheme light --contrast no-preference --forced-colors none`. `--forced-colors` alone means `active`.
- `outline-width` reads `3px` on a field without focus, because `outline: none` leaves the width at `medium`. Read the focus ring only after clicking the field, and check `outline-style` is `solid`.
- Forced colours in dark use the same page and text colours as dark more contrast, `#000000` and `#ffffff`. Run forced colours with `--contrast no-preference`, where the app's own colours (`#0a0a0a`, `#fafafa`, `#71717a`) differ from the system's, so a match proves the browser replaced them.
- Chromium's emulated forced palette is a Windows high-contrast one. In dark, links are yellow, `GrayText` is green (`#3ff23f`) and `Highlight` is cyan (`#1aebff`). So the `Notes` link, the sidebar's links and the note cards turn yellow, placeholders, the disabled `Save` button and skeletons turn green, and focus rings turn cyan. The current sidebar link loses its background but stays bold. In light, `Canvas` is `#ffffff`, `CanvasText` `#000000` and `GrayText` `#600000`.
- A skeleton bone has `forced-color-adjust: none`, so the browser leaves its colours alone and the `GrayText` rule picks its colour. If the bone check prints `#27272a`, the app's dark skeleton colour, that rule didn't apply.
- `style` prints computed colours as `rgb()` with the hex beside it. `light-dark()` resolves to one of its two colours, so the hex matches one half of the token.
- `screenshot` grows the viewport to the page's height and takes a plain capture. Playwright's own full-page capture lost emulated forced colours on any page taller than the window, so `style` read forced colours while the PNG showed the plain dark theme. If a forced-colours screenshot looks like dark mode, check that the script still does this.
