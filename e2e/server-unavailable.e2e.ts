import { expect, status, test } from "./fixtures.ts";

const api = (url: URL) => url.pathname.startsWith("/api/");

test("keeps typing while the server can't be reached, then saves it with Try again", async ({
  page,
  seed,
  unique,
}) => {
  const note = await seed({ title: `Unreachable ${unique}` });
  const body = page.getByRole("textbox", { name: "Note" });
  await page.goto(`/notes/${note.id}`);
  await expect(status(page, "All changes saved")).toBeVisible();

  await page.route(api, (route) => route.abort("connectionrefused"));
  await body.fill("Written with no server");
  await expect(
    page.getByRole("alert").filter({
      hasText: "Couldn't reach the server. Your changes are still here.",
    })
  ).toBeVisible();
  await expect(status(page, "Not saved")).toBeVisible();
  await expect(body).toHaveValue("Written with no server");

  await page.unroute(api);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(status(page, "All changes saved")).toBeVisible();
  await page.reload();
  await expect(body).toHaveValue("Written with no server");
});
