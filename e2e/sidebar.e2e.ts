import { expect, test } from "./fixtures.ts";

test("remembers a hidden sidebar after a reload, and shows it again", async ({
  page,
}) => {
  const toggle = page.getByRole("button", { name: "Sidebar" });
  const tags = page.getByRole("navigation", { name: "Notes by tag" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await expect(tags).toBeVisible();

  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(tags).toBeHidden();
  await page.reload();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(tags).toBeHidden();

  await toggle.click();
  await expect(tags).toBeVisible();
  await page.reload();
  await expect(tags).toBeVisible();
});

test("keeps the tags on a phone, where there's no sidebar to hide", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Sidebar" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("navigation", { name: "Notes by tag" })
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Sidebar" })).toBeHidden();
});

test("hides and shows the sidebar with its shortcut while typing a note", async ({
  page,
  seed,
  unique,
}) => {
  const note = await seed({ title: `Shortcut ${unique}`, body: "Draft" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(`/notes/${note.id}`);
  const body = page.getByRole("textbox", { name: "Note" });
  const tags = page.getByRole("navigation", { name: "Notes by tag" });
  await body.click();

  await page.keyboard.press("ControlOrMeta+Backslash");
  await expect(tags).toBeHidden();
  await expect(body).toBeFocused();

  await page.keyboard.press("ControlOrMeta+Backslash");
  await expect(tags).toBeVisible();
  await expect(body).toHaveValue("Draft");
});
