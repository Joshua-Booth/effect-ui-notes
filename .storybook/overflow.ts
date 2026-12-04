import { page } from "vitest/browser";

export const defaultViewport = { width: 1200, height: 900 };

export const sidewaysOverflowAt = async (widths: ReadonlyArray<number>) => {
  const overflow: Record<number, number> = {};

  for (const width of widths) {
    await page.viewport(width, defaultViewport.height);
    const { scrollWidth, clientWidth } = document.documentElement;
    overflow[width] = scrollWidth - clientWidth;
  }

  await page.viewport(defaultViewport.width, defaultViewport.height);

  return overflow;
};
