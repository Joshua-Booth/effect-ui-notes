# effect-ui-notes

A small notes app for trying out Effect UI, the UI library in Effect 4.2. Effect runs the whole stack, from the server to the views, so a typed error goes from the database to the screen.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshot-dark.png" />
  <img alt="The list of notes, with tags in a sidebar and two pinned notes at the top" src="docs/screenshot-light.png" />
</picture>

## Stack

- Effect UI for the views, and Effect's HttpApi for the server and its typed client
- Drizzle on PGlite, a Postgres that runs from a folder, so there's no database to install
- StyleX with W3C design tokens, and i18next for the text
- Feature-Sliced Design for the layout
- Storybook, Vitest, Playwright and Stryker for the tests

## Run it

You need Git and [mise], which installs the right Node and pnpm versions.

```sh
git clone https://github.com/Joshua-Booth/effect-ui-notes.git
cd effect-ui-notes
mise install
pnpm install
pnpm dev
```

The app runs at `http://localhost:5173`, with the API on port 4000. It keeps its data in `.data/pglite`, and adds a few sample notes when that's empty.

## Check it

```sh
pnpm check
pnpm check:all
```

`check` covers formatting, types, lint, spelling, unused code and the unit tests. `check:all` also runs every story and the end-to-end tests in Chromium, so run `pnpm exec playwright install chromium` once first.

`CLAUDE.md` has the rest: every command, the layout rules, the tests and the gotchas.

Note: Effect UI is unstable, so its API may change.

## Licence

[0BSD](./LICENSE), apart from the [downloaded skills](./.claude/skills/THIRD-PARTY-LICENSES.md).

[mise]: https://mise.jdx.dev/
