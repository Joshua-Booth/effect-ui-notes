import { expect, noteLink, status, test } from "./fixtures.ts";

test("filters by a tag from the sidebar, and leads back to it from a note", async ({
  page,
  seed,
  unique,
}) => {
  const tag = `trip ${unique}`;
  const tagged = await seed({ title: `Tagged ${unique}`, tags: [tag] });
  const other = await seed({ title: `Untagged ${unique}` });
  const sidebar = page.getByRole("navigation", { name: "Notes by tag" });
  const heading = page.getByRole("heading", { name: `Notes tagged “${tag}”` });

  await page.goto("/");
  await expect(noteLink(page, other)).toBeVisible();
  await sidebar.getByRole("link", { name: `${tag}, 1 note` }).click();
  await expect(heading).toBeVisible();
  await expect(page).toHaveURL(
    `/?tag=${encodeURIComponent(tag).replaceAll("%20", "+")}`
  );
  await expect(noteLink(page, other)).toBeHidden();

  await noteLink(page, tagged).click();
  await expect(status(page, "All changes saved")).toBeVisible();
  // The tag isn't the page any more, but it's still where the note was
  // opened from.
  await expect(
    sidebar.getByRole("link", { name: `${tag}, 1 note` })
  ).toHaveAttribute("aria-current", "true");
  await page.goBack();
  await expect(heading).toBeVisible();
  await page.goForward();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue(
    tagged.title
  );
});

test("adds a tag while editing, saves it, and counts it in the sidebar", async ({
  page,
  seed,
  unique,
}) => {
  const tag = `new ${unique}`;
  const note = await seed({ title: `Needs a tag ${unique}` });
  await page.goto(`/notes/${note.id}`);
  await expect(status(page, "All changes saved")).toBeVisible();

  await page.getByRole("combobox", { name: "Tags" }).fill(tag);
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: `Remove tag ${tag}` })
  ).toBeVisible();
  await expect(status(page, "All changes saved")).toBeVisible();
  await expect(
    page
      .getByRole("navigation", { name: "Notes by tag" })
      .getByRole("link", { name: `${tag}, 1 note` })
  ).toBeVisible();

  const saved = await page.request.get(`/api/notes/${note.id}`);
  expect(await saved.json()).toMatchObject({ tags: [tag] });
});
