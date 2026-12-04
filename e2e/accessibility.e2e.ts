import type { AxeResults } from "axe-core";

import { createRequire } from "node:module";

import { expect, status, test } from "./fixtures.ts";

const axeScript = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

const themes = [
  { colorScheme: "light", contrast: "no-preference" },
  { colorScheme: "dark", contrast: "no-preference" },
  { colorScheme: "light", contrast: "more" },
  { colorScheme: "dark", contrast: "more" },
] as const;

interface Axe {
  readonly run: (context: Document) => Promise<AxeResults>;
}

// Stories check each component on its own. This checks whole pages, where
// landmarks, headings and names from different components meet.
test("every page passes axe in all four themes", async ({
  page,
  seed,
  unique,
}) => {
  const tag = `checked ${unique}`;
  const note = await seed({
    title: `Checked ${unique}`,
    body: "Some text",
    tags: [tag],
  });
  const pages = [
    {
      path: "/",
      ready: page.getByRole("link", { name: new RegExp(`^${note.title} `) }),
    },
    {
      path: `/?tag=${encodeURIComponent(tag)}`,
      ready: page.getByRole("heading", { name: `Notes tagged “${tag}”` }),
    },
    { path: `/notes/${note.id}`, ready: status(page, "All changes saved") },
    {
      path: "/notes/missing",
      ready: page.getByRole("heading", { name: "Note not found" }),
    },
    {
      path: "/nowhere",
      ready: page.getByRole("heading", { name: "Page not found" }),
    },
  ];

  for (const theme of themes) {
    await page.emulateMedia(theme);
    for (const { path, ready } of pages) {
      await page.goto(path);
      await expect(ready).toBeVisible();
      await page.addScriptTag({ path: axeScript });
      const violations = await page.evaluate(async () => {
        const { axe } = globalThis as unknown as { axe: Axe };
        const results = await axe.run(document);
        return results.violations.map(({ id, nodes }) => ({
          id,
          targets: nodes.map(({ target }) => target.join(" ")),
        }));
      });
      expect(
        violations,
        `${path}, ${theme.colorScheme}, contrast ${theme.contrast}`
      ).toEqual([]);
    }
  }
});
