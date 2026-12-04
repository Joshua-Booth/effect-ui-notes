---
paths:
  - "src/**/copy.ts"
  - "src/shared/i18n/**/*.ts"
---

# Text and languages

i18next, behind `#shared/i18n`. Each slice keeps its strings in `ui/copy.ts`: an `en` object, a `ResourceNamespaceMap` entry for its namespace (the slice's path, like `"pages/note"`), and `export const t = defineNamespace("pages/note", en)`.

- `t("key")` is typed, so a missing key doesn't compile, and `src/shared/i18n/__tests__/copy-keys.test.ts` fails on a key nothing in its slice uses.
- Plurals use i18next's `_one` / `_other` suffixes with `{ count }`. Dates go through `{{when, datetime(...)}}`, numbers through `formatCount`.
- `?locale=en-XA` turns on the pseudo-locale: every UI string accented, about 30% longer and in brackets, so hard-coded English and text that can't grow show up. The values put into templates (titles, tags, dates) stay as they are. Storybook's Language toolbar does the same.
- Views escape text, so interpolation doesn't (`escapeValue: false`).
- The `i18n-best-practices` skill's rules for writing text apply. Its step for keeping translation files in sync doesn't, as typed `t()` and the copy-keys test do that job.
