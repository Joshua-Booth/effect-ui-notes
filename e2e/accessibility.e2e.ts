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
  readonly run: (
    context: Document,
    options: { readonly rules: Record<string, { readonly enabled: boolean }> }
  ) => Promise<AxeResults>;
}

type Page = Parameters<Parameters<typeof test>[2]>[0]["page"];

// Every page the app has, and what shows once each has loaded.
const pagesOf = (page: Page, note: { id: string }, tag: string) => [
  {
    path: "/",
    ready: page
      .getByRole("list", { name: "All notes" })
      .getByRole("listitem")
      .first(),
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

// The names of the buttons in the page's accessibility tree, which leaves out
// anything hidden.
const buttonNames = async (page: Page) => {
  const tree = await page.locator("body").ariaSnapshot();
  return [...tree.matchAll(/- button "([^"]+)"/g)].map(([, name]) => name);
};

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
  const pages = pagesOf(page, note, tag);

  for (const theme of themes) {
    await page.emulateMedia(theme);
    for (const { path, ready } of pages) {
      await page.goto(path);
      await expect(ready).toBeVisible();
      await page.addScriptTag({ path: axeScript });
      const violations = await page.evaluate(async () => {
        const { axe } = globalThis as unknown as { axe: Axe };
        // Voice control users say the name they see, so it must hold the
        // visible text. axe keeps this rule off by default.
        const results = await axe.run(document, {
          rules: { "label-content-name-mismatch": { enabled: true } },
        });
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

// A screen reader lists buttons by name, so two with one name can't be told
// apart, like a sidebar retry and a page retry both called "Try again".
test("no two buttons on a page share a name", async ({
  page,
  seed,
  unique,
}) => {
  const tag = `named ${unique}`;
  const note = await seed({
    title: `Named ${unique}`,
    body: "Some text",
    tags: [tag],
  });
  for (const { path, ready } of pagesOf(page, note, tag)) {
    await page.goto(path);
    await expect(ready).toBeVisible();
    const names = await buttonNames(page);
    const repeated = names.filter((name, i) => names.indexOf(name) !== i);
    expect(repeated, path).toEqual([]);
  }
});
