import type { Page } from "@playwright/test";

import { expect, noteLink, type Seeded, test } from "./fixtures.ts";

// Whether `first` is listed above `second`.
const above = (page: Page, first: Seeded, second: Seeded) =>
  page
    .getByRole("main")
    .getByRole("link")
    .evaluateAll(
      (links, { a, b }) => {
        const at = (title: string) =>
          links.findIndex((link) => link.textContent?.startsWith(title));
        return at(a) !== -1 && at(a) < at(b);
      },
      { a: first.title, b: second.title }
    );

test("pins a note from its menu above newer notes, and it stays pinned", async ({
  page,
  seed,
  unique,
}) => {
  const note = await seed({ title: `Pin me ${unique}` });
  const newer = await seed({ title: `Newer ${unique}` });
  await page.goto("/");
  await expect(noteLink(page, note)).toBeVisible();
  expect(await above(page, newer, note)).toBe(true);

  await page.getByRole("button", { name: `Actions for ${note.title}` }).click();
  await page.getByRole("menuitem", { name: "Pin" }).click();
  await expect.poll(() => above(page, note, newer)).toBe(true);
  await expect(page.getByRole("heading", { name: "Pinned" })).toBeVisible();

  await page.reload();
  await expect(noteLink(page, note)).toBeVisible();
  expect(await above(page, note, newer)).toBe(true);
});
