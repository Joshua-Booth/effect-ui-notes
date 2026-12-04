import type { Page } from "@playwright/test";

import { expect, status, test } from "./fixtures.ts";

const api = (url: URL) => url.pathname.startsWith("/api/");

// Holds every API request until the returned function is called, so the page
// shows its skeleton first.
const holdApi = async (page: Page) => {
  const held = Promise.withResolvers<void>();
  await page.route(api, async (route) => {
    await held.promise;
    await route.continue();
  });
  return held.resolve;
};

interface LayoutShift extends PerformanceEntry {
  readonly value: number;
  readonly hadRecentInput: boolean;
}

const recordShifts = (page: Page) =>
  page.addInitScript(() => {
    const shifts: Array<number> = [];
    Object.assign(globalThis, { layoutShifts: shifts });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<LayoutShift>) {
        if (!entry.hadRecentInput) {
          shifts.push(entry.value);
        }
      }
    }).observe({ type: "layout-shift", buffered: true });
  });

const totalShift = async (page: Page) => {
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(done)));
  return page.evaluate(() =>
    (
      globalThis as unknown as { layoutShifts: Array<number> }
    ).layoutShifts.reduce((sum, value) => sum + value, 0)
  );
};

// The skeletons match the loaded layout, so nothing moves when data arrives.
for (const width of [1280, 390]) {
  test(`the list stays put when it loads, at ${width}px`, async ({
    page,
    seed,
    unique,
  }) => {
    await seed({
      title: `Steady ${unique}`,
      body: "Body",
      tags: [`steady ${unique}`],
    });
    await page.setViewportSize({ width, height: 800 });
    await recordShifts(page);
    const release = await holdApi(page);

    await page.goto("/");
    await expect(status(page, "Loading notes…")).toBeVisible();
    release();
    await expect(
      page.getByRole("link", { name: new RegExp(`^Steady ${unique} `) })
    ).toBeVisible();
    expect(await totalShift(page)).toBe(0);
  });

  test(`the editor stays put when it loads, at ${width}px`, async ({
    page,
    seed,
    unique,
  }) => {
    const note = await seed({
      title: `Steady note ${unique}`,
      body: "Body",
      tags: [`edit ${unique}`],
    });
    await page.setViewportSize({ width, height: 800 });
    await recordShifts(page);
    const release = await holdApi(page);

    await page.goto(`/notes/${note.id}`);
    await expect(status(page, "Loading note…")).toBeVisible();
    release();
    await expect(status(page, "All changes saved")).toBeVisible();
    expect(await totalShift(page)).toBe(0);
  });
}
