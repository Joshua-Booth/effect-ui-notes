---
paths:
  - "vite.config.ts"
  - "oxlint.config.ts"
  - "lint/**"
  - "stryker.config.mjs"
  - "tsconfig.json"
  - "package.json"
  - ".storybook/*.ts"
  - "playwright.config.ts"
---

# Tooling

## Vite

- `vite.config.ts` imports nothing from `tokens/`. The token generator runs as a child process, because a file vite.config imports becomes a config dependency, and every edit to it would restart Vite.
- `vite.config.ts` leaves the DevTools plugin out when `STORYBOOK=true` or `STRYKER=true`, or they would race `pnpm dev` for port 4774.
- When `vite.config.ts` changes, Vite restarts, and the new DevTools plugin can try to take port 4774 before the old one lets go. The log says `Effect UI DevTools could not start ... EADDRINUSE`, and the MCP server stays down until `pnpm dev` restarts.

## oxlint and the `ui` plugin

- The project's own rules live in `lint/` as an oxlint plugin named `ui`. Each rule's message says what to do.
- oxlint loads `jsPlugins` relative to the config file, so the plugins only resolve from the project's `oxlint.config.ts`.
- oxlint loads `lint/ui-plugin.ts` through Node's type stripping, so `lint/` can't use enums, namespaces or parameter properties, and its imports keep their `.ts`. Keep `@oxlint/plugins` on oxlint's exact version.
- A rule that reports a whole method chain reports at its first line, where an `oxlint-disable-next-line` beside a later `.attr(...)` can't reach it. Report the part that's wrong, like the method's name.

## Stryker

- Stryker's incremental report keeps results for files it no longer mutates. After changing `mutate`, delete `reports/stryker-incremental.json`.

## TypeScript and Storybook

- tsconfig's `include` lists `.storybook/*.ts`. A plain `".storybook"` entry includes nothing, because TypeScript skips dot folders.
- Storybook treats `.storybook/preview.ts` as CSF4 only when it imports something named `definePreview` from a path containing "storybook". `#.storybook/define-preview` qualifies. In CSF4 mode Storybook ignores the preview annotations from presets, so the HTML renderer and every addon's preview go in `addons`, which that `definePreview` does. `@storybook/html` has no `definePreview` of its own.
