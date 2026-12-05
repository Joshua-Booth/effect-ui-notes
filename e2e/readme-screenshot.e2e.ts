import { expect, test } from "./fixtures.ts";

const width = 1280;
const height = 800;

test.use({ viewport: { width, height }, deviceScaleFactor: 2 });

for (const scheme of ["light", "dark"] as const) {
  test(`photographs the list of notes for the README, ${scheme}`, async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/");
    await expect(
      page.getByRole("link", { name: /^Kitchen quote/ })
    ).toBeVisible();
    // Ends under the last row that fits, so no note is cut in half.
    const bottom = await page
      .getByRole("main")
      .getByRole("listitem")
      .evaluateAll(
        (rows, fold) =>
          Math.max(
            ...rows
              .map((row) => row.getBoundingClientRect().bottom)
              .filter((edge) => edge <= fold)
          ),
        height
      );
    // The Playwright extension keeps its servers running between runs, so
    // the sample notes' ages drift. Only `pnpm e2e` starts them fresh.
    const file = `screenshot-${scheme}.png`;
    await page.screenshot({
      path:
        process.env.README_SCREENSHOTS === "true"
          ? `docs/${file}`
          : testInfo.outputPath(file),
      clip: { x: 0, y: 0, width, height: Math.ceil(bottom) },
    });
  });
}
