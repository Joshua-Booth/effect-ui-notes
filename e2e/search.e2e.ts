import { expect, noteLink, test } from "./fixtures.ts";

test("finds notes by their text, and keeps the search on reload and Back", async ({
  page,
  seed,
  unique,
}) => {
  const match = await seed({
    title: `Dinner ${unique}`,
    body: "Roast the Kūmara first",
  });
  const other = await seed({ title: `Lunch ${unique}`, body: "Toast" });
  const box = page.getByRole("searchbox", { name: "Search notes" });

  await page.goto("/");
  await expect(noteLink(page, other)).toBeVisible();
  await box.click();
  await page.keyboard.type(`kumara ${unique}`);
  await expect(noteLink(page, other)).toBeHidden();
  await expect(noteLink(page, match)).toBeVisible();
  await expect(box).toBeFocused();
  await expect(page).toHaveURL(`/?q=kumara+${unique}`);

  await page.reload();
  await expect(noteLink(page, match)).toBeVisible();
  await noteLink(page, match).click();
  await expect(page.getByRole("textbox", { name: "Note" })).toBeVisible();
  await page.goBack();
  await expect(box).toHaveValue(`kumara ${unique}`);
  await expect(noteLink(page, other)).toBeHidden();

  await box.fill(`zebra ${unique}`);
  await expect(
    page.getByText(`No notes match “zebra ${unique}”.`)
  ).toBeVisible();
});
