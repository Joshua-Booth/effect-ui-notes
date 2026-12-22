import { expect } from "storybook/test";

import { CreateNoteFormCases } from "./create-note-form.cases.ts";

import { fromCase } from "#.storybook/cases";
import preview from "#.storybook/preview";

const meta = preview.meta({ title: "pages/notes-index/CreateNoteForm" });

export const Empty = meta.story(fromCase(CreateNoteFormCases.empty));
export const Untitled = meta.story(fromCase(CreateNoteFormCases.untitled));
export const Creating = meta.story(fromCase(CreateNoteFormCases.creating));
export const Failed = meta.story(fromCase(CreateNoteFormCases.failed));

Untitled.test("asks for a title", async ({ canvas }) => {
  await expect(
    canvas.getByRole("textbox", { name: "New note" })
  ).toHaveAccessibleDescription("Give the note a title.");
});

Empty.test(
  "takes focus to the title when Create is pressed without one, and doesn't shake it when motion is reduced",
  async ({ canvas, userEvent }) => {
    await expect(matchMedia("(prefers-reduced-motion: reduce)").matches).toBe(
      true
    );
    const title = canvas.getByRole("textbox", { name: "New note" });
    await userEvent.click(canvas.getByRole("button", { name: "Create note" }));
    await expect(title).toHaveFocus();
    await expect(title).toHaveAccessibleDescription("Give the note a title.");
    await expect(title.getAnimations()).toHaveLength(0);
  }
);
