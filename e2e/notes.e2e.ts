import { expect, noteLink, status, test } from "./fixtures.ts";

test("creates a note, saves typing by itself, and keeps it after a reload", async ({
  page,
  unique,
}) => {
  const title = `Trip ${unique}`;
  await page.goto("/");
  await page.getByRole("textbox", { name: "New note" }).fill(title);
  await page.getByRole("button", { name: "Create note" }).click();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue(title);
  await expect(page).toHaveURL(/\/notes\/[\w-]+$/);

  await page.getByRole("textbox", { name: "Note" }).fill("Ferry at nine");
  await expect(status(page, "Unsaved changes")).toBeVisible();
  await expect(status(page, "All changes saved")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("textbox", { name: "Note" })).toHaveValue(
    "Ferry at nine"
  );
  await page.getByRole("link", { name: "Notes", exact: true }).click();
  await expect(
    page.getByRole("link", { name: new RegExp(`^${title} `) })
  ).toContainText("Ferry at nine");
});

test("makes one note when a lost create is typed again after a reload", async ({
  page,
  unique,
}) => {
  const title = `Lost ${unique}`;
  const create = async () => {
    await page.getByRole("textbox", { name: "New note" }).fill(title);
    await page.getByRole("button", { name: "Create note" }).click();
  };
  await page.goto("/");
  await page.route("**/api/notes/*", (route) => route.abort());
  await page.route("**/api/notes", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await route.fetch();
    return route.abort();
  });
  await create();
  await expect(page.getByText("Couldn't create the note.")).toBeVisible();

  await page.unrouteAll();
  await page.reload();
  await create();
  await expect(page.getByRole("textbox", { name: "Title" })).toHaveValue(title);
  await page.getByRole("link", { name: "Notes", exact: true }).click();
  await expect(
    page.getByRole("link", { name: new RegExp(`^${title} `) })
  ).toHaveCount(1);
});

test("saves a draft on the way out instead of dropping it", async ({
  page,
  seed,
  unique,
}) => {
  const note = await seed({ title: `Draft ${unique}` });
  await page.goto(`/notes/${note.id}`);
  await expect(status(page, "All changes saved")).toBeVisible();

  await page
    .getByRole("textbox", { name: "Note" })
    .fill("Typed just before leaving");
  await page.getByRole("link", { name: "Notes", exact: true }).click();
  await expect(noteLink(page, note)).toContainText("Typed just before leaving");

  const saved = await page.request.get(`/api/notes/${note.id}`);
  await expect(saved).toBeOK();
  expect(await saved.json()).toMatchObject({
    body: "Typed just before leaving",
  });
});

test("asks before leaving changes it can't save, and stays when asked to", async ({
  page,
  seed,
  unique,
}) => {
  const note = await seed({ title: `Blank ${unique}` });
  const question = page.getByRole("group", {
    name: "Your changes aren't saved.",
  });
  const notes = page.getByRole("link", { name: "Notes", exact: true });
  await page.goto(`/notes/${note.id}`);
  await expect(status(page, "All changes saved")).toBeVisible();

  await page.getByRole("textbox", { name: "Title" }).fill("");
  await notes.click();
  await expect(question).toBeVisible();
  await question.getByRole("button", { name: "Stay" }).click();
  await expect(question).toBeHidden();
  await expect(page).toHaveURL(new RegExp(`/notes/${note.id}$`));

  await notes.click();
  await question.getByRole("button", { name: "Leave without saving" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(noteLink(page, note)).toBeVisible();
});

test("deletes a note at once, and Undo brings it back", async ({
  page,
  seed,
  unique,
}) => {
  const note = await seed({ title: `Doomed ${unique}`, body: "Keep me" });
  await page.goto(`/notes/${note.id}`);
  await expect(status(page, "All changes saved")).toBeVisible();

  await page.getByRole("button", { name: `Delete ${note.title}` }).click();
  const toast = page.getByRole("dialog", { name: `Deleted “${note.title}”.` });
  await expect(toast).toBeVisible();
  await expect(page).toHaveURL(/\/$/);
  await expect(noteLink(page, note)).toBeHidden();
  await expect
    .poll(async () =>
      (await page.request.get(`/api/notes/${note.id}`)).status()
    )
    .toBe(404);

  await toast.getByRole("button", { name: "Undo" }).click();
  await expect(noteLink(page, note)).toContainText("Keep me");
  await expect(await page.request.get(`/api/notes/${note.id}`)).toBeOK();
});
