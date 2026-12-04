import { expect } from "storybook/test";

import { NotFoundPageCases } from "./not-found-page.cases.ts";

import { fromCase } from "#.storybook/cases";
import preview from "#.storybook/preview";

const meta = preview.meta({ title: "pages/not-found/NotFoundPage" });

export const NotFound = meta.story(fromCase(NotFoundPageCases.notFound));

NotFound.test(
  "says nothing is here and links back to all notes",
  async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { name: "Page not found" })
    ).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: "Back to all notes" })
    ).toHaveAttribute("href", "/");
  }
);
