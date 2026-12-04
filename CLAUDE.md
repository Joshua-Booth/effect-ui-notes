# effect-ui-notes

An experiment: a notes app built with Effect UI (`effect/ui` in effect 4.2), an Effect HttpApi server, Drizzle on PGlite, StyleX, i18next and Feature-Sliced Design. No SSR.

## Read before writing Effect or Effect UI code

- `node_modules/effect/AGENTS.md` and `node_modules/effect/CLAUDE.md`
- `node_modules/effect/ai-docs/src/90_ui/*/LLMS.md`: one guide per topic (basics, composition, data, testing, kit, routing)
- The worked example app in `node_modules/effect/ai-docs/src/90_ui/fixtures/`

Use these, not the web. `ui.effect.website` and the archived `effect-ui` repo describe an older API.

## Rules for each part of the code

Each file in `.claude/rules/` loads when you read or edit a file it covers. A rule doesn't load for a search, or for a file that doesn't exist yet, so read the one you need before writing new code there.

- `effect-ui.md`: components, Commands, Queries, toasts, focus and the runtime's surprises
- `api.md`: the HttpApi contract, the server, the database and how errors reach the views
- `styling.md`: StyleX, `#shared/ui`, hover and press, loading states, icons and the sidebar
- `text.md`: copy, i18next and the pseudo-locale
- `tokens.md`: the design tokens and their contrast rules
- `tests.md`: which test to write, and the gotchas in each kind
- `tooling.md`: Vite, oxlint and the `ui` plugin, Stryker, Storybook's setup and TypeScript

## Commands

Run scripts through mise, so the pinned Node and pnpm are used: `mise exec -- pnpm <script>`. `package.json` lists them all.

- `pnpm dev` runs the API on :4000 and Vite on :5173, and regenerates the tokens when a `.tokens.json` file is saved. Restart it after adding a package: pnpm can move Vite to a new folder, and the running one then serves a blank app with no error.
- Run `pnpm format`, then `pnpm check`, before saying a change is done. Run `pnpm check:all` when a view changed, which adds every story and the e2e tests in Chromium. Run `pnpm mutate` after changing logic in `model/` or `tokens/resolver.ts`.
- `pnpm e2e` retakes the README's screenshots in `docs/`. They come out the same on every run, so a changed image means the list looks different. Commit it with the change.
- `pnpm audit:deps` isn't part of `check`, because it needs the network.

The dev API delays every request by 300–900ms (`FAKE_LATENCY_MS`, default 600) so loading and saving states are visible. Start with `FAKE_LATENCY_MS=0 pnpm dev` to turn it off. Tests never go through it. `pnpm dev` also sets `SAMPLE_NOTES=true`, which adds a few notes when the database is empty. `API_PORT`, `DATA_DIR` and `DEVTOOLS_PORT` move the API, its database folder and the DevTools server, which is how the verify skill runs a second copy.

## Layout

Feature-Sliced Design v2.1, pages first. A layer imports only from layers below it: app → pages → widgets → features → entities → shared. oxlint, Steiger and knip enforce most of this, and their messages say what to do.

- Start new code in the page that uses it. Move it down a layer only when a second slice needs it.
- Import another slice only through its public API, like `#entities/note` (see `imports` in package.json). Inside a slice, use relative imports.
- A slice uses only FSD's standard segments: `ui/` for components and the slice's `copy.ts`, `model/` for Schemas, messages and pure functions, `api/` for Commands, and `config/` for constants. Custom segments belong only in `app/` and `shared/`.
- `model/` never produces words. It returns a code such as `"tooLong"`, and `ui/` turns that into text.
- Server-only code ends in `.server.ts` or lives in `shared/db`. The browser build fails if anything imports it.
- When a view trips oxlint's caps on complexity or nesting, pull the inner part out into a named function, like `statusLine(h, status)`.

## Checking the running app

While `pnpm dev` runs, the `effect-ui` MCP server in `.mcp.json` lists component instances, reads any instance's Model and query results, explains why a message happened (`get_chain`), and dispatches messages. Use it to check a behaviour instead of guessing from the code.

To prove a user-facing change end to end, use the `verify-notes` skill, and update its map of journeys when one changes. Never drive the user's `pnpm dev` on :5173, with that skill or with `playwright-cli`.

The other skills in `.claude/skills/` come from the public registry, pinned in `skills-lock.json`. Where `feature-sliced-design` differs from this project, the project wins: kebab-case file names, and the `widgets/` layer stays.

## Gotchas

- Run oxlint with explicit paths. `oxlint --type-aware` with no path hangs.
- `lefthook run pre-commit --file <path>` stages the files it's given. Test the hook with real commits in a scratch repo, not in this one.
- macOS file names ignore case. Rename `Foo.ts` to `foo.ts` with `mv`, never by writing the new file and deleting the old one.

@AGENTS.md
