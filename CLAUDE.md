# effect-ui-notes

An experiment: a notes app built with Effect UI (`effect/ui` in effect 4.2), an Effect HttpApi server, Drizzle on PGlite, StyleX, i18next and Feature-Sliced Design. No SSR.

## Read before writing Effect or Effect UI code

- `node_modules/effect/AGENTS.md` and `node_modules/effect/CLAUDE.md`
- `node_modules/effect/ai-docs/src/90_ui/*/LLMS.md`: one guide per topic (basics, composition, data, testing, kit, routing)
- The worked example app in `node_modules/effect/ai-docs/src/90_ui/fixtures/`

Use these, not the web. `ui.effect.website` and the archived `effect-ui` repo describe an older API.

## Commands

Run through mise so the pinned Node and pnpm are used: `mise exec -- pnpm <script>`.

| Command                           | What it does                                                                                                                                                  |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                        | API on :4000 (`node --watch`) and Vite on :5173, which proxies `/api`                                                                                         |
| `pnpm format`                     | Format everything with oxfmt, sorting imports by FSD layer                                                                                                    |
| `pnpm check`                      | Format check, tokens check, typecheck (with Effect diagnostics), oxlint, Steiger, stylelint, spell check, knip, unit tests                                    |
| `pnpm check:all`                  | `check`, then every story as a test in headless Chromium, then the e2e tests                                                                                  |
| `pnpm test` / `pnpm test:browser` | Unit tests only / browser tests only                                                                                                                          |
| `pnpm e2e`                        | Playwright end-to-end tests in `e2e/`, against a fresh production build, its own API and a database of sample notes. It also retakes the README's screenshots |
| `pnpm lint:css`                   | stylelint over `base.css` and the `<style>` blocks in HTML files. StyleX styles are TypeScript, which stylelint can't read                                    |
| `pnpm audit:deps`                 | Fails on any high or critical advisory in the installed packages. Not part of `check`, because it needs the network                                           |
| `pnpm knip`                       | Unused files, exports and dependencies                                                                                                                        |
| `pnpm spell`                      | Spell check with cspell in British and US English. Add real words to `words` in `cspell.json`                                                                 |
| `pnpm mutate`                     | Mutation testing with Stryker over the logic (`model/`, `shared/lib`, the pseudo-locale, the token resolver). Fails under 90%                                 |
| `pnpm storybook`                  | Storybook on :6006. It also serves Storybook's MCP server at `/mcp` (in `.mcp.json`), which finds, links and tests stories                                    |
| `pnpm tokens`                     | Regenerate `src/shared/ui/tokens.stylex.ts` and `themes.ts` from `tokens/`. `pnpm dev` does it when a `.tokens.json` file is saved                            |
| `pnpm db:generate`                | Write a migration after changing `src/shared/db/schema.ts`                                                                                                    |
| `pnpm db:reset`                   | Delete the local database in `.data/`                                                                                                                         |

Run `pnpm format`, then `pnpm check`, before saying a change is done. Run `pnpm check:all` when a view changed. Run `pnpm mutate` after changing logic in `model/` or `tokens/resolver.ts`; it reports to `reports/mutation/index.html`.

The dev API delays every request by 300–900ms (`FAKE_LATENCY_MS`, default 600) so loading and saving states are visible. Start with `FAKE_LATENCY_MS=0 pnpm dev` to turn it off. Tests never go through it. `pnpm dev` also sets `SAMPLE_NOTES=true`, which adds a few notes when the database is empty. `API_PORT`, `DATA_DIR` and `DEVTOOLS_PORT` move the API, its database folder and the DevTools server, which is how the verify skill runs a second copy.

## Layout

Feature-Sliced Design v2.1, pages first. A layer imports only from layers below it: app → pages → widgets → features → entities → shared.

```
src/
  app/        entrypoint/ (browser.ts, node.server.ts), root/ (App: route → page), api-routes/ (HttpApi handlers)
  pages/      notes-index/, note/: a page and everything only it uses
  widgets/    tag-nav/: the sidebar of tags, on both pages
  features/   toggle-pin/: the pin button, on the list and in the editor
  entities/   note/ (NoteCard, titleProblem), tag/ (TagChip, tagProblem)
  shared/     api/ (contract, Notes client, queries), db/ (server only), i18n/ (i18next setup),
              lib/, routes/, testing/ (fixtures for tests and cases), ui/ (StyleX design system)
tokens/       design tokens (W3C DTCG 2025.10), their resolver and generator, and the contrast test
lint/         the project's own oxlint rules (`ui/…`) and their tests
.storybook/   preview, CSF4 setup, fromCase, and the four-theme check
e2e/          Playwright end-to-end tests against the production build
```

- Start new code in the page that uses it. Move it down a layer only when a second slice needs it. Steiger fails on a slice with one user.
- Import another slice only through its public API: `#pages/note`, `#entities/note`, `#shared/api`. These map to each slice's `index.ts` (see `imports` in package.json). Inside a slice, use relative imports. Export only what another slice uses; knip fails on the rest.
- A slice uses FSD's standard segments and nothing else:
  - `ui/`: components, their view helpers, and `copy.ts` (the slice's strings).
  - `model/`: Schemas, messages, and pure functions over the Model.
  - `api/`: the slice's Commands.
  - `config/`: constants such as the autosave delay.

  Custom segments belong only in `app/` and `shared/`.

- `model/` never produces words. It returns a code such as `"tooLong"`, and a function in `ui/` turns that into text (`titleProblemText`).
- Server-only code ends in `.server.ts` or lives in `shared/db`. A Vite plugin fails the browser build if anything imports it.
- File names are kebab-case (`note-editor.ts`), enforced by oxlint's `unicorn/filename-case`. Component and export names stay PascalCase.
- Test code lives in a `__tests__/` folder beside the code it covers, so a segment like `ui/` lists only the real files: `ui/note-editor.ts`, `ui/__tests__/note-editor.story.test.ts`.
- oxlint caps complexity at 6, block depth at 2, nested calls at 4 and parameters at 4. When a view trips them, pull the inner part out into a named function such as `statusLine(h, status)`.
- oxlint also runs SonarJS's recommended rules (no nested ternaries, no super-linear regexes, among others), the security and dependency-ban rules, Storybook's rules for `*.stories.ts`, Playwright's for `e2e/`, and a rule that every `oxlint-disable` gives its reason.
- The project's own rules live in `lint/` as an oxlint plugin named `ui`:
  - `ui/style-tokens`: in `stylex.create`, colours, spacing (margin, padding, gap), radii, font sizes and line heights come from tokens, or a `calc()` built on one. Keywords such as `auto`, `0`, `transparent` and the forced-colours system colours are allowed, and so is `lineHeight: 1`. No colour literal anywhere, shadows and gradients included.
  - `ui/icon-button-tip`: a button styled with `iconButton.root` is drawn inside `withTip` or `tipped`, or in a helper that takes a `TipTrigger`.
  - `ui/no-title-attribute`: no `title` through `attr` or `attrs`.
  - `ui/literal-copy-keys`: `t` from a slice's `copy.ts` takes a key written out in full.
- The pre-commit hook formats the staged files and runs `stylelint --fix` on staged CSS and HTML, stages the result, then lints and spell checks them. It lints only the paths `pnpm lint` covers.

## How a request and its errors flow

`shared/api/contract.ts` is the HttpApi contract. The server implements it, and the browser derives its client from it.

- `NoteNotFound` (404) and `NoteConflict` (409) cross the wire as the same classes.
- In the browser, `Notes` keeps those and turns every other failure (network, decoding, unexpected status) into `ApiUnavailable`.
- Components never call `Notes`. I/O goes through a `Command.Service` (in the slice's `api/`) or a `Query.Service` (in `shared/api/queries/`). Each component file builds `XNoDeps` and exports `X = XNoDeps.pipe(Component.provide(...))` with its own Command and Query layers. Those need `Notes`, which `app/entrypoint/browser.ts` provides once as `Notes.layerHttp`. Tests and cases provide `Notes.layerMemory`, `Notes.layerPending` (never answers) or `Notes.layerUnavailable()` (always fails) instead.
- Map typed errors with `Match.valueTags` or `SaveProblem.match`, never with a catch-all. A new error in the contract should fail to compile until each view handles it.
- A query that fails after it has succeeded keeps the old value in `previousSuccess`. Keep showing it, with a notice and a retry, instead of replacing the view: a failed reload shouldn't take away what the user was looking at. `AsyncResult.value` already falls back to it.
- The API uses `HttpApiMiddleware.ProblemDetails`, so a request that fails decoding gets a 400 problem that lists each failing field.
- Every Command that calls `Notes` ends with `onDefect(failureMessage)` from `#shared/lib`, so a crash logs and gives the component its failure message instead of leaving it waiting forever.
- Saves carry the `version` they started from. The server refuses a stale one with `NoteConflict`, which carries its current copy.

## Text and languages

i18next, behind `#shared/i18n`. Each slice keeps its strings in `ui/copy.ts`: an `en` object, a `ResourceNamespaceMap` entry for its namespace (the slice's path, like `"pages/note"`), and `export const t = defineNamespace("pages/note", en)`.

- `t("key")` is typed, so a missing key doesn't compile. `src/shared/i18n/__tests__/copy-keys.test.ts` fails on a key nothing in its slice uses.
- Plurals use i18next's `_one` / `_other` suffixes with `{ count }`. Dates go through `{{when, datetime(...)}}`, numbers through `formatCount`.
- Write `t("…")` with a literal key, so the copy-keys test can see it. `ui/literal-copy-keys` fails on any other.
- `?locale=en-XA` turns on the pseudo-locale: every UI string accented and about 30% longer (the `pseudo-localization` package), in brackets, so hard-coded English, text that can't grow and cut-off text all show up. Templates are converted when their namespace is defined, so the values put into them (titles, tags, dates) stay as they are. Storybook's Language toolbar does the same.
- Views escape text, so interpolation doesn't (`escapeValue: false`).

## Styling

- StyleX only. The one hand-written stylesheet is `src/shared/ui/base.css`. oxlint runs the StyleX plugin's rules (valid styles, valid shorthands, no unused styles).
- Anything that responds to the pointer takes `states.layer` from `#shared/ui` for hover and press: a see-through tint on `background-image`, above the control's own `background-color`. That's how a filled control, the current tag or a button on a hovered row still shows hover, so give a control its fill with `backgroundColor` and never a `:hover` background of its own. A row that holds its own buttons takes `states.hover`, with no pressed tint, because pressing a button also makes every element around it `:active`. `states.held` keeps the pressed tint on a trigger whose menu is open, and `states.iconText` darkens a muted icon on hover. Hover only applies under `@media (hover: hover)`, so a tap doesn't leave it on. 32px icon-only buttons use `iconButton`. Text links change colour and underline instead, and menu items and suggestions use the kit's highlight (`popover.highlighted`).
- Use the wrappers in `#shared/ui` (`button`, `TextField`, `TextAreaField`, `link`, `SidebarLayout`) and `sx(...)` to pass StyleX styles to `.class(...)`. To put a button beside an input, pass it as `TextField`'s `action`, which keeps both on one row at `control.height`. `labelHidden` keeps a field's label for screen readers only, for a field already named by its fieldset's legend.
- For anything that waits on the network, use `Loading` with `Skeleton` shapes shaped like the content, and `pendingButton` for a button whose action is running. `Loading` hides its shapes from screen readers, announces its label, and only appears after 200ms. `pendingButton` keeps its label in place but invisible, so the button keeps its width and name, and centres a `Spinner` over it. It marks itself `aria-busy` and `aria-disabled` rather than `disabled`, because Chromium moves focus off a button that turns disabled, and keyboard users lose their place. So its `update` must ignore a press while the action runs. Pass `unavailable` for a button that can't act yet, like Save with nothing to save, for the same reason.
- When a submit is refused because of what the user typed, count it in the Model and pass the count to `shake` from `#shared/ui` (or `refusals` on `TextField`), and move focus to the field. The shake alternates two identical keyframes, because only a new animation name makes the browser play it again, and it is off under reduced motion. Server failures don't shake. The Storybook test browser runs with `reducedMotion: "reduce"`, so stories can only check that nothing shakes; check the shake itself with the verify skill, which runs with full motion.
- Text heights come from the `lineHeight` tokens, and skeleton bones (`skeleton.textSm` and friends) match them, so nothing jumps when content arrives.
- `sx(...)` only passes class names, so it throws on dynamic StyleX styles (function styles), which need inline styles. Give each size its own static style instead.
- `stylex.create` must be statically evaluable: no helper functions inside it.
- Import tokens from `#shared/tokens.stylex`. StyleX only resolves an import path that ends in `.stylex`, so keep that suffix, and keep the alias in `vite.config.ts` in step with package.json.
- Never edit `tokens.stylex.ts` or `themes.ts`: both are generated from `tokens/`. See Design tokens below.
- Anything that paints the page background uses `page.root` from `#shared/ui`, so text and background always come from the same theme.
- In forced-colours mode the browser replaces author colours. Anything shown only by its background, like a skeleton bone, needs a system colour such as `GrayText` there.
- Style state through the kit's data attributes and the Model. Never read the DOM.
- Icons come from Lucide: `icon(h, Pin)` from `#shared/ui`, with `import { Pin } from "lucide"`. It draws Lucide's shapes with Effect UI's SVG builders, in `currentColor`, hidden from screen readers. An icon that switches between outline and filled, like the pin, keeps `fill` at `currentColor` and fades `fillOpacity` with a transition, so a second quick click turns the fade around instead of jumping. Icons that only start an action, or only show inside a menu that closes on pick, don't animate: the press scale is their feedback.
- The tag sidebar hides from the toggle in the header, above 720px. The `App` keeps `sidebarOpen` in its Model and puts `data-sidebar="closed"` on `<main>`, which carries the `sidebarShell` marker from `#shared/ui`, and `SidebarLayout` reacts with `stylex.when.ancestor(...)`, so the pages never hear about it. The column shrinks to 0 and the sidebar fades and turns `visibility: hidden`, which also takes it away from screen readers and the Tab key. `KeyValueStore` remembers the choice in `localStorage`, and `appProps` reads it before the App mounts, so a hidden sidebar doesn't slide shut on every load. ⌘\\ on a Mac and Ctrl+\\ elsewhere (`HtmlSubscription.shortcuts`) do the same, even while typing. No browser uses them, and Notion does the same. `appProps` reads which from the user agent, for the toggle's tooltip and `aria-keyshortcuts`. Focus inside the sidebar when it hides moves to the toggle, through `FocusOutOfSidebar`, a command that reads `document` because Effect UI has none that asks where focus is. The content is capped at the 752px it has beside the open sidebar and centred, so hiding the sidebar moves it without making its lines longer.
- Route changes run in a view transition (`.viewTransition(["navigate"])`). The header and sidebar have their own `viewTransitionName`, so they stay put while the content cross-fades. Browsers skip it under reduced motion.

## Design tokens

`tokens/` holds the tokens in the W3C Design Tokens (DTCG) 2025.10 format, in three tiers:

1. `palette.tokens.json`: raw colours. Nothing outside `tokens/` uses these.
2. `light.tokens.json`: colour roles, named for the job and the WCAG rule they meet: `color.surface*` are backgrounds, `color.overlay*` are the see-through hover and pressed tints, `color.shadow*` are the see-through shadows under a popup, `color.text*` is text, `color.borderControl`, `color.borderDanger` and `color.focus` are control edges and focus. `dark.tokens.json` and the `*-more-contrast.tokens.json` files only change values.
3. `base.tokens.json`: sizes, including line heights and the component tokens `control` (height, border width) and `focus` (outline width).

`notes.resolver.json` defines four themes: light, dark, and a more-contrast version of each. The generated CSS follows the system: `light-dark()` for the colour scheme and `@media (prefers-contrast: more)` for contrast. `moreContrast` from `#shared/ui` turns on more contrast for an element and everything inside it, whatever the system says.

Each colour role says in `$extensions["nz.joshuabooth.contrast"]` which surfaces it must stand out against and by how much: text 4.5:1 (7:1 in the more-contrast themes), control edges and focus 3:1. `tokens/__tests__/contrast.test.ts` checks every pair in all four themes. A new colour needs a rule, or `"decorative": true` if nothing depends on seeing it.

`color.overlayHover` and `color.overlayPressed` are the hover and pressed tints that `states` paints over every control. Both are grey with alpha, so they show on whatever is behind them. A solid hover colour matched the hovered row's `surfaceSubtle`, so the ⋯ button showed no hover of its own on a hovered row, and the current tag, already `surfaceSubtle`, showed none at all. A colour with alpha can only be decorative, because the contrast test needs an opaque colour to measure.

## Tests

Pick the cheapest test that can fail for the right reason:

1. **Unit** (`model/__tests__/*.test.ts`): the pure functions in `model/`. Stryker mutates these, so test each branch, not just the happy path.
2. **Story** (`*.story.test.ts`): `update` alone. Send messages, assert the Model and exactly which Commands were issued.
3. **Scene** (`*.scene.test.ts`): the real view with no DOM. Find elements by role and name, type and click, and resolve Commands by hand.
4. **Play** (`*.play.test.ts`): mounted for real on `TestHost`, with real Commands over `Notes.layerMemory`, and time moved with `TestClock`. Write few.
5. **Cases** (`*.cases.ts`): named states, one file per component. Each one shows in the DevTools workbench at `/__workbench/<Component>/<case>` and becomes a story with `fromCase` from `#.storybook/cases`. Build them from `#shared/testing`: `makeNote`, `sampleNotes`, and `atUrl(url, notesLayer)` for a component that needs the Router.
6. **Stories** (`*.stories.ts`): CSF4. `const meta = preview.meta({ title })` with `preview` from `#.storybook/preview`, then `export const X = meta.story(fromCase(Cases.x))`. Put interactions in `X.test("what it proves", async ({ canvas, userEvent }) => ...)`. Each story and test runs in real Chromium with reduced motion. Axe fails it on any violation in the story's own theme, and `.storybook/themes.ts` then re-runs the colour rules in the other three themes. The toolbar switches theme and language by hand.
7. **Server** (`src/app/api-routes/__tests__/*.server.test.ts`): `HttpApiTest` with the real handlers on in-memory PGlite.
8. **Contrast** (`tokens/__tests__/contrast.test.ts`): every colour pair the tokens declare, in every theme.
9. **Lint rules** (`lint/__tests__/*.test.ts`): oxlint's `RuleTester` from `oxlint/plugins-dev`, run by Vitest with the unit tests. Take the cases from real code in the app, and check that a rule reports where an `oxlint-disable-next-line` can reach it.
10. **End to end** (`e2e/*.e2e.ts`): Playwright against the production build, served by `vite preview` on free ports with its own API and a database in a temporary folder, so it never touches `pnpm dev`. Only what needs the whole stack: saving through the real server and reloading, leaving with real navigation and history, deleting and Undo, `localStorage`, axe on whole pages in all four themes, and no layout shift while pages load. The tests run at once against one database, so each names what it makes with the `unique` fixture and never relies on the rest of the list. Traces of failures go to `reports/e2e/`. The `readme` project runs first, while the database holds only the sample notes, and writes `docs/screenshot-light.png` and `docs/screenshot-dark.png`. They come out the same on every run, so a changed image in `git status` means the list looks different. Commit it with the change.

Both Story and Scene refuse to move on while a Command or event is unacknowledged. Use `expectExact(...)`, `resolve(...)`, `emitted(...)` and `keepPending(...)`, and resolve every Command before the test ends.

## Inspecting the running app

While `pnpm dev` runs, the `effect-ui` MCP server in `.mcp.json` (127.0.0.1:4774) can list component instances, read any instance's Model and query results, explain why a message happened (`get_chain`), and `dispatch` messages. The overlay in the page's corner shows the same data. Use it to check a behaviour instead of guessing from the code.

`pnpm e2e` replays the main journeys on every `check:all`. To prove a new user-facing change end to end, use the `verify-notes` skill in `.claude/skills/verify-notes/`. It launches an isolated copy of the app with its own ports, database and headless Chromium, drives it by role and name, and keeps evidence in `.verify/runs/<id>/artifacts/`. It can emulate the four themes, forced colours and a phone-sized viewport. Its `features/` folder is the map of user journeys. Update it when a journey changes.

Four skills from the public registry live in `.claude/skills/`, pinned in `skills-lock.json`. `npx skills install` restores them and `npx skills update -p` updates them. The formatter skips their folders so they stay identical to the pinned versions.

- `feature-sliced-design`: the official FSD guidance. Where its examples differ from this project, the project wins: kebab-case file names, and the existing `widgets/` layer stays.
- `playwright-cli`: drive a browser with `npx playwright cli`. Never point it at the user's `pnpm dev` (:5173). For proof of a user-facing change, use `verify-notes`.
- `i18next-localization`: for adding i18n to an app. This one already has it, so it rarely applies.
- `i18n-best-practices`: rules for writing any user-facing text. Its step for keeping translation files in sync doesn't apply: copy lives in each slice's `ui/copy.ts`, typed `t()` catches a missing key, and a test catches an unused one.

## Gotchas found so far

- `lightningcss` must not lower `light-dark()` (`Features.LightDark` is excluded in `vite.config.ts`). Lowering it silently breaks every colour.
- Run oxlint with explicit paths. `oxlint --type-aware` with no path hangs.
- Every icon-only button gets a tooltip from `withTip` in `#shared/ui`, and nothing else does. Its text is the start of the button's accessible name (`Pin` for `Pin <title>`), and it's `aria-hidden`, because screen readers already read the name. The kit's `Tooltip` leaves `open` to the component that draws it, so each one has a Model field: `tip` on `NotesIndexPage` and `PinButton`, `deleteTip` on `NotePage`. `ui/icon-button-tip` fails on an icon button without one, the toast's ✕ included (`tip` on `ToastHost` holds the toast whose tooltip shows). No `title` attributes: the browser's own tooltip is slow, can't be styled and never shows on focus. The one exception, marked where it's set, is the exact date on a note card's `Edited 2m ago`: it sits inside the card's link, which can't hold a focusable tooltip. `tipGroup` around neighbours, like the editor's pin and delete, shows the next one at once.
- A kit `Menu` numbers its triggers by how often its `trigger` part runs in its own render. Called from inside a `Tooltip`'s `view`, the number changed once the menu opened, the menu lost its anchor and opened in the page's top-left corner. Draw the `Menu` inside the `Tooltip` instead: `tipped` in `#shared/ui` does that for `ActionMenu`.
- Opening a menu from the keyboard (ArrowDown) doesn't count as pressing its trigger, so the trigger's tooltip stays open over the menu. `NotesIndexPage` clears `tip` when a menu opens and refuses `RequestedTip` while one is open. When Escape closes a menu, focus goes back to its ⋯ and the tooltip shows, as it does for any keyboard focus.
- `lefthook run pre-commit --file <path>` stages the files it's given, because the format job has `stage_fixed`. Test the hook with real commits in a scratch repo, not in this one.
- PGlite won't create a missing parent folder. `Database.layer` creates `dataDir` first.
- In Effect UI tests, a Subscription key includes its key value, such as `autosave:1`.
- ARIA attributes take strings: `.attr("aria-pressed", "true")`, not `true`. Pass `undefined`, not `null`, to leave an attribute out.
- `h.queries` exists only on the view helper a Def passes to `view`, not on `Html.H<M>`. Pass a query result into a helper as a parameter.
- A child component carries its Layer requirements in its type, so a slot that takes one is typed `View.Content<M, R>`, not `View.Content<M>`.
- Use `aria-label` only when the visible text is part of it. Otherwise axe's `label-content-name-mismatch` fails, and voice-control users can't say what they see. To add words for screen readers, put them in a `visuallyHidden` span and `aria-hidden` the visible parts.
- Two buttons on one page need different names. The sidebar's retry says "Load tags again", not "Try again".
- `vite.config.ts` imports nothing from `tokens/`. The token generator runs as a child process, because a file vite.config imports becomes a config dependency, and every edit to it would restart Vite.
- `vite.config.ts` leaves the DevTools plugin out when `STORYBOOK=true` (set by the Storybook CLI) or `STRYKER=true` (set by `pnpm mutate`, which also drops the browser test project). Otherwise they would race `pnpm dev` for port 4774.
- When `vite.config.ts` changes, Vite restarts, and the new DevTools plugin can try to take port 4774 before the old one lets go. The log says `Effect UI DevTools could not start ... EADDRINUSE` and the MCP server stays down until `pnpm dev` restarts.
- A second Vite dev server for this folder needs `--bypass-lock`. The verify skill passes it.
- A page keyed by its path alone keeps its last query result when only the search changes, so switching tags showed the old list under the new heading. The App keys `NotesIndexPage` by its tag as well. After a route change it moves focus to `main`, like the skip link.
- A skeleton has to match the real layout's gaps and borders too, not just the shapes. Measure the skeleton's shapes against the loaded elements at the same width; the note page's matches to within 1px.
- Restart `pnpm dev` after adding a package. pnpm can move Vite to a new folder and delete the old one. The running Vite then can't find its own browser client and sends the HTML page for `/@vite/client` instead, so the app stays blank with no error until the server restarts.
- tsconfig's `include` lists `.storybook/*.ts`. A plain `".storybook"` entry includes nothing, because TypeScript skips dot folders.
- Storybook treats `.storybook/preview.ts` as CSF4 only when it imports something named `definePreview` from a path containing "storybook". `#.storybook/define-preview` qualifies. In CSF4 mode Storybook ignores the preview annotations from presets, so the HTML renderer and every addon's preview go in `addons`, which that `definePreview` does. `@storybook/html` has no `definePreview` of its own.
- Clicking an `<a href>` in a story can navigate Storybook's iframe: `Router.memory` doesn't catch DOM link clicks. Assert a link's `href` instead.
- StyleX rejects `createTheme` unless its result is assigned straight to a `const`. The generator writes one per token group.
- oxlint loads `jsPlugins` relative to the config file, so the plugins only resolve from the project's `oxlint.config.ts`.
- Stryker rewrites the sandbox's tsconfig with the TypeScript JS API, which TypeScript 7 doesn't have. `stryker.config.mjs` points `tsconfigFile` at no file to skip it, which is safe while tsconfig has no `extends` or `references`.
- Stryker's incremental report keeps results for files it no longer mutates. After changing `mutate`, delete `reports/stryker-incremental.json`.
- Component keys must be unique across the whole view of the component that renders them, not just among siblings. Two `PinButton`s keyed `"pin"` in different list items crash the view with "renders two children at PinButton[pin]".
- An element, with the components and focus inside it, survives a move only between keyed siblings of the same parent (Effect UI uses `moveBefore()`). Moved to another parent, it's rebuilt and focus is lost. That's why the notes index is one list, with the group headings inside the first item of each group.
- `Command.afterRefetch` holds a Command's success until every query it invalidated has reloaded, but the queries land one by one before that. While it runs, show the state the user asked for from the Model, not `!props.x`. A Story's `expectExact` doesn't compare `afterRefetch`.
- `Case.make` widens string literals in props, and the cases then lose their key types. Build them through a typed helper, like `at(current, layer)` in the tag-nav cases.
- `HttpApiMiddleware.layerProblemDetails` has to be provided after the handlers, which require it. The server tests use the same `ProblemDetails` layer from `api-routes`.
- The verify skill's API process doesn't restart when server code changes. Run `api-stop`, then `api-start`.
- macOS file names ignore case. Rename `Foo.ts` to `foo.ts` with `mv`, never by writing the new file and deleting the old one.
- `$.send(ToastProvider, ...)` adds the provider's shared requirement to the sender's type, and it rises through every parent up to the provider, so a page that renders the sender stops compiling. Post a toast with the `ShowToast` Command from `#shared/ui`, which writes to the kit's `Toaster`. Only a component drawn inside the provider's closure, like the Undo buttons, sends to it directly.
- `Toaster.layer` is provided once, on the App. `ShowToast.layer` provides it too, so a feature works alone in a story, and the app builds both from one memo map, so they share a Toaster. `src/app/root/__tests__/app.play.test.ts` fails if they ever stop sharing, because a second Toaster has no relay to draw its toasts.
- The kit's toast actions send their messages to the component whose closure draws them, so a toast can't carry an Undo handler. The toast's `id` carries what Undo needs (`deleted-note:<id>`, `deleted-tag:<json>`), and the `ToastHost` picks the Undo component from it.
- A component's run is interrupted when it unmounts, so a page can't run a delete it then leaves, and a row can't run one that removes it. Deletes run in the `App`: `NotePage` and `NotesIndexPage` emit `RequestedDelete` or `RequestedDeleteTag` and leave or move focus at once, and the `App` runs the Command and its toast. The `App` also passes the deletes still running to `NotesIndexPage` as `deleting`, which leaves them out of the list. A Command's optimistic patch only reaches query entries already loaded when it's issued, so without this a list that loads mid-delete shows the note again.
- A note's delete toast shows when Delete is pressed, not when the delete lands, because the note has already left the list. The App posts it with the kit's `loading` type, which holds its timer, and clears the type with `UpdateToast` once the delete lands. If the delete fails, `ShowToast` with the same id turns it into the error in place, or shows it again if it was dismissed. `Undo` pressed before then waits: the server answers 200 to restoring a note that isn't deleted yet, so a restore that overtook its delete would leave the note deleted. A tag's toast still waits for the server, because its Undo needs the ids of the notes the server took the tag off.
- A parent's Commands run before its children re-render with new props. The note page sets `deleting` and navigates in one update, so the editor's `Router.blocked` hold can still catch that navigation. `leaveStep` lets a note being deleted go, so the editor retries it at once. Without that check the navigation was blocked and dropped with no prompt.
- Pinning from the list asks for a view transition of type `reorder`, and `base.css` names each card (`data-reorders`) with `match-element` only while one runs. A name lifts an element out of the page's cross-fade, so naming the cards all the time would change every navigation. A failed pin can't animate back: the runtime drops a Command's optimistic patch when its run ends, in a render before the result message reaches `update`, so a transition asked for there starts after the note has moved.
- In StyleX, a `stylex.when.ancestor(...)` condition outranks a media query at the same level, and the StyleX lint rule refuses one with a nested object as its value. To keep the sidebar's row of tags on a narrow screen while it's hidden, `SidebarLayout` is written mobile first: the hiding sits inside `@media (min-width: 721px)`, so it can't apply below that.
- `localStorage` throws where the browser blocks site storage, and `KeyValueStore.layerStorage` reads it while the layer builds, which would stop the app from starting. `browserStorage` in `app/root` falls back to memory.
- Every story test starts at 1200×900, whatever the test before it did. A test that needs a phone width sets it with `page.viewport` and puts it back to `defaultViewport` from `#.storybook/overflow` in a `finally`.
- Testing Library gives an element inside a `visibility: hidden` ancestor an empty accessible name, so a query by name can't find it even with `hidden: true`. To prove something is hidden, wait for the page to load, then check that `queryByRole` finds nothing.
- Oxlint loads `lint/ui-plugin.ts` through Node's type stripping, so `lint/` can't use enums, namespaces or parameter properties, and its imports keep their `.ts`. Keep `@oxlint/plugins` on oxlint's exact version.
- A rule that reports a whole method chain reports at its first line, where an `oxlint-disable-next-line` beside a later `.attr(...)` can't reach it. Report the part that's wrong, like the method's name. Oxlint's `RuleTester` counts columns from 0, where ESLint counts from 1.
- SonarJS's `assertions-in-tests` doesn't count `assert` from Vitest or `@effect/vitest` as an assertion in a plain `it`, and doesn't check `it.effect` at all. In a plain `it`, assert with `expect`. Linted with the whole project it reports this only now and then, but the pre-commit hook lints the staged files alone, and there it always does.
- Playwright loads `playwright.config.ts` again in each worker. The first load picks free ports and a database folder and puts them in the environment, which the workers inherit, so every test reaches the same servers.
- A tooltip opens on focus only when the focus came from the keyboard. Calling `focus()` after a mouse click, as a Playwright script might, doesn't open it.
- A view can't return `null`. Return `View.text("")` for nothing.
- `toHaveAttribute(name, false)` asserts an attribute's absence in Scene tests. `null` is a type error.
- The kit's toasts render `data-starting-style` until measured, so a story that checks `toBeVisible()` right away can see opacity 0. Wait with `waitFor`.
- A `visuallyHidden` span is absolutely positioned, so it escapes a scroll container that isn't positioned and widens the page. The sidebar's tag row at phone widths made the whole page scroll sideways until its `overflowX: auto` root got `position: relative`. The `WorstCase` stories (`worstCaseNote` in `#shared/testing`) check for sideways scrolling at 320, 768 and 1280px with `sidewaysOverflowAt` from `#.storybook/overflow`.
- Give a box its border widths side by side (`borderTopWidth`, `borderInlineStartWidth`, …), not `borderWidth: 0` plus overrides: StyleX orders shorthands and longhands its own way. Children that paint a background or a focus ring inside a rounded box take `borderRadius: "inherit"`, so their corners match the box's.
- Testing Library's `userEvent.click` sends a `click` with no `pointerType`. The kit's `Menu` reads that as a keyboard click and toggles shut the menu its `mousedown` just opened. In stories, open a menu from the keyboard (focus the trigger, press Enter or ArrowDown), then click its items. The menu also ignores the pointer for its first two frames (`pointer-events: none`), so wait for that to clear before clicking an item. A real mouse sends `pointerType: "mouse"` and works.
- A query served from the cache when a component mounts again arrives first as a settled `Success`, even when it's stale, and only then refetches. "Not waiting" doesn't mean fresh. The note editor takes a newer copy through a Subscription keyed on `props.note.version`, and `takesNewer` only lets it replace the draft when nothing would be lost.
- `mode: "queue"` orders a Command's runs within one component instance, grouped by its `group` args. `SetPinned` queues per note id, so a note's pins must come from one place: the list page, or the note page's `PinButton`.
- The kit's `Combobox` with `multiple` asks to empty its text whenever its list closes (`RequestedInputValue` with reason `"input-clear"`), and on Escape with the list closed asks to drop every value (`Picked` with reason `"escape-key"`). The note editor's tags field refuses both, so a typed tag isn't lost and Escape can't wipe the tags. The combobox also keeps two `role="status"` live regions in the form, so tests find the editor's save status as the only `p` with that role.
- To move focus when a component mounts, send a message from a keyed Subscription (`Subscription.make("mounted", props.tag, ...)`) and run `HtmlCommand.focus` in `update`. A focus Command from `init` runs after the first commit, and in Storybook `fromCase` mounts into a detached `div`, so the element isn't in the document yet. `DeleteTagPrompt` does this.

@AGENTS.md
