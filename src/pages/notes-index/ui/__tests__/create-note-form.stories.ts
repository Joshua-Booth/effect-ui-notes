import { expect, waitFor } from "storybook/test";

import { CreateNoteFormCases } from "./create-note-form.cases.ts";

import { fromCase } from "#.storybook/cases";
import preview from "#.storybook/preview";

// Chromium moves focus off a button that turns disabled at its next rendering step, not at once.
const afterNextPaint = () =>
  new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  );

const meta = preview.meta({ title: "pages/notes-index/CreateNoteForm" });

export const Empty = meta.story(fromCase(CreateNoteFormCases.empty));
export const SlowServer = meta.story(fromCase(CreateNoteFormCases.slowServer));
export const Untitled = meta.story(fromCase(CreateNoteFormCases.untitled));
export const Creating = meta.story(fromCase(CreateNoteFormCases.creating));
export const Failed = meta.story(fromCase(CreateNoteFormCases.failed));

Empty.test(
  "clears the field once the note exists",
  async ({ canvas, userEvent }) => {
    const title = canvas.getByRole("textbox", { name: "New note" });
    await userEvent.type(title, "Groceries{Enter}");
    await expect(title).toHaveValue("");
  }
);

SlowServer.test(
  "keeps the button's width and focus while the note is created",
  async ({ canvas, userEvent }) => {
    await userEvent.type(
      canvas.getByRole("textbox", { name: "New note" }),
      "Groceries"
    );
    const idle = canvas.getByRole("button", { name: "Create note" });
    const width = idle.getBoundingClientRect().width;
    idle.focus();
    await userEvent.keyboard("{Enter}");

    await waitFor(() =>
      expect(
        canvas.getByRole("button", { name: "Create note" })
      ).toHaveAttribute("aria-busy", "true")
    );
    const busy = canvas.getByRole("button", { name: "Create note" });
    await expect(busy.getBoundingClientRect().width).toBe(width);
    await afterNextPaint();
    await expect(busy).toHaveFocus();
  }
);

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
