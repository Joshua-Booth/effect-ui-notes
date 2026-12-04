---
paths:
  - "**/__tests__/**"
  - "e2e/**"
  - ".storybook/**"
---

# Tests

Pick the cheapest test that can fail for the right reason:

1. **Unit** (`model/__tests__/*.test.ts`): the pure functions in `model/`. Stryker mutates these, so test each branch, not just the happy path.
2. **Story** (`*.story.test.ts`): `update` alone. Send messages, assert the Model and exactly which Commands were issued.
3. **Scene** (`*.scene.test.ts`): the real view with no DOM. Find elements by role and name, type and click, and resolve Commands by hand.
4. **Play** (`*.play.test.ts`): mounted for real on `TestHost`, with real Commands over `Notes.layerMemory`, and time moved with `TestClock`. Write few.
5. **Cases** (`*.cases.ts`): named states, one file per component. Each one shows in the DevTools workbench at `/__workbench/<Component>/<case>` and becomes a story with `fromCase` from `#.storybook/cases`. Build them from `#shared/testing`: `makeNote`, `sampleNotes`, and `atUrl(url, notesLayer)` for a component that needs the Router.
6. **Stories** (`*.stories.ts`): CSF4. `const meta = preview.meta({ title })` with `preview` from `#.storybook/preview`, then `export const X = meta.story(fromCase(Cases.x))`. Put interactions in `X.test("what it proves", async ({ canvas, userEvent }) => ...)`. Each story and test runs in real Chromium with reduced motion. Axe fails it on any violation in the story's own theme, and `.storybook/themes.ts` then re-runs the colour rules in the other three themes.
7. **Server** (`src/app/api-routes/__tests__/*.server.test.ts`): `HttpApiTest` with the real handlers on in-memory PGlite.
8. **Contrast** (`tokens/__tests__/contrast.test.ts`): every colour pair the tokens declare, in every theme.
9. **Lint rules** (`lint/__tests__/*.test.ts`): oxlint's `RuleTester`, run by Vitest with the unit tests. Take the cases from real code in the app, and check that a rule reports where an `oxlint-disable-next-line` can reach it.
10. **End to end** (`e2e/*.e2e.ts`): Playwright against the production build, with its own API and a database in a temporary folder, so it never touches `pnpm dev`. Only what needs the whole stack: saving through the real server and reloading, real navigation and history, deleting and Undo, `localStorage`, axe on whole pages in all four themes, and no layout shift while pages load. The tests run at once against one database, so each names what it makes with the `unique` fixture and never relies on the rest of the list. Traces of failures go to `reports/e2e/`.

Tests and cases provide `Notes.layerMemory`, `Notes.layerPending` (never answers) or `Notes.layerUnavailable()` (always fails) in place of `Notes.layerHttp`.

## Story and Scene

- Both refuse to move on while a Command or event is unacknowledged. Use `expectExact(...)`, `resolve(...)`, `emitted(...)` and `keepPending(...)`, and resolve every Command before the test ends. `expectExact` doesn't compare `afterRefetch`.
- A Subscription key includes its key value, such as `autosave:1`.
- `Case.make` widens string literals in props, and the cases then lose their key types. Build them through a typed helper, like `at(current, layer)` in the tag-nav cases.

## Stories in Chromium

- Every story test starts at 1200×900. A test that needs a phone width sets it with `page.viewport` and puts it back to `defaultViewport` from `#.storybook/overflow` in a `finally`. The `WorstCase` stories check for sideways scrolling at 320, 768 and 1280px with `sidewaysOverflowAt`.
- Clicking an `<a href>` in a story can navigate Storybook's iframe, as `Router.memory` doesn't catch DOM link clicks. Assert a link's `href` instead.
- Testing Library gives an element inside a `visibility: hidden` ancestor an empty accessible name, so a query by name can't find it even with `hidden: true`. To prove something is hidden, wait for the page to load, then check that `queryByRole` finds nothing.
- The kit's toasts render `data-starting-style` until measured, so `toBeVisible()` right away can see opacity 0. Wait with `waitFor`.
- `userEvent.click` sends a `click` with no `pointerType`, which the kit's `Menu` reads as a keyboard click, so it shuts the menu its `mousedown` just opened. Open a menu from the keyboard (focus the trigger, press Enter or ArrowDown), then click its items. The menu ignores the pointer for its first two frames, so wait for that to clear first.
- The note editor's tags combobox keeps two `role="status"` live regions in the form, so find the editor's save status as the only `p` with that role.
- A tooltip opens on focus only when the focus came from the keyboard. Calling `focus()` after a mouse click doesn't open it.
- Stories run with reduced motion, so they can only check that nothing shakes or animates.

## Linting tests

SonarJS's `assertions-in-tests` doesn't count `assert` from Vitest or `@effect/vitest` in a plain `it`, and doesn't check `it.effect` at all. In a plain `it`, assert with `expect`. The pre-commit hook lints staged files alone, and there it always reports this.
