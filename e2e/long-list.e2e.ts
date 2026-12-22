import type { Page } from "@playwright/test";

import { expect, noteLink, type Seeded, test } from "./fixtures.ts";

const count = 130;
let tag = "";
// Oldest first, so the last one is at the top of the list.
const notes: Array<Seeded> = [];

test.describe.configure({ mode: "default" });

test.beforeAll(async ({ seed, unique }) => {
  tag = unique;
  for (let index = 0; index < count; index++) {
    notes.push(await seed({ title: `${tag} ${index}`, tags: [tag] }));
  }
});

const listItems = (page: Page) =>
  page.getByRole("main").getByRole("list").getByRole("listitem");

const scrollTop = (page: Page) => page.evaluate(() => Math.round(scrollY));

const topOf = async (page: Page, note: Seeded) =>
  Math.round((await noteLink(page, note).boundingBox())!.y);

const scrollTo = async (page: Page, note: Seeded) => {
  await page.mouse.move(640, 400);
  await expect(async () => {
    await page.mouse.wheel(0, 600);
    await expect(noteLink(page, note)).toBeInViewport({
      ratio: 1,
      timeout: 100,
    });
  }).toPass({ intervals: [50] });
};

test("reaches the oldest note by scrolling, drawing only the rows nearby", async ({
  page,
}) => {
  await page.goto(`/?tag=${tag}`);
  await expect(noteLink(page, notes.at(-1)!)).toBeVisible();
  expect(await listItems(page).count()).toBeLessThan(count / 2);

  await scrollTo(page, notes[0]!);
  await expect(listItems(page).last()).toHaveAttribute(
    "aria-setsize",
    String(count)
  );
  expect(await listItems(page).count()).toBeLessThan(count / 2);
  await expect(page.getByRole("button", { name: "Show more" })).toBeHidden();
});

test("comes back to the same place in the list from a note", async ({
  page,
}) => {
  await page.goto(`/?tag=${tag}`);
  await scrollTo(page, notes[10]!);
  const top = await topOf(page, notes[10]!);

  await noteLink(page, notes[10]!).click();
  await expect(page.getByRole("textbox", { name: "Note" })).toBeVisible();
  await page.goBack();
  await expect.poll(() => topOf(page, notes[10]!)).toBe(top);
});

test("stays put when the note at the top of the screen is pinned", async ({
  page,
}) => {
  await page.goto(`/?tag=${tag}`);
  await scrollTo(page, notes[40]!);
  await noteLink(page, notes[40]!).evaluate((link) => {
    link.scrollIntoView({ block: "start" });
  });
  await expect.poll(() => topOf(page, notes[40]!)).toBeLessThan(5);
  const before = await scrollTop(page);

  await page
    .getByRole("button", { name: `Actions for ${notes[40]!.title}` })
    .click();
  await page.getByRole("menuitem", { name: "Pin" }).click();
  await expect(noteLink(page, notes[40]!)).not.toBeInViewport();
  expect(await scrollTop(page)).toBe(before);
  await expect(noteLink(page, notes[39]!)).toBeInViewport();
});
