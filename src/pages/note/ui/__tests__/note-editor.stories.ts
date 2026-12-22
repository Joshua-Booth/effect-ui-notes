import { expect, waitFor, within } from "storybook/test";

import { NoteEditorCases, theirs } from "./note-editor.cases.ts";

import { fromCase } from "#.storybook/cases";
import { offlineBrowser } from "#.storybook/offline";
import preview from "#.storybook/preview";

const meta = preview.meta({ title: "pages/note/NoteEditor" });

const saveStatus = (canvasElement: HTMLElement) =>
  canvasElement.querySelector<HTMLElement>('p[role="status"]');

export const Clean = meta.story(fromCase(NoteEditorCases.clean));
export const Edited = meta.story(fromCase(NoteEditorCases.edited));
export const Offline = meta.story({
  ...fromCase(NoteEditorCases.offline),
  beforeEach: offlineBrowser,
});
export const InvalidTitle = meta.story(fromCase(NoteEditorCases.invalidTitle));
export const Unavailable = meta.story(fromCase(NoteEditorCases.unavailable));
export const Deleted = meta.story(fromCase(NoteEditorCases.deleted));
export const BroughtBack = meta.story(fromCase(NoteEditorCases.broughtBack));
export const Conflict = meta.story(fromCase(NoteEditorCases.conflict));
export const TagNotAdded = meta.story(fromCase(NoteEditorCases.tagNotAdded));
export const KnownTags = meta.story(fromCase(NoteEditorCases.knownTags));
export const PickingTags = meta.story(fromCase(NoteEditorCases.pickingTags));
export const LeavePrompt = meta.story(fromCase(NoteEditorCases.leavePrompt));
export const LeavePromptTag = meta.story(
  fromCase(NoteEditorCases.leavePromptTag)
);

export const ConflictDark = meta.story({
  ...fromCase(NoteEditorCases.conflict),
  globals: { scheme: "dark" },
});

export const ConflictMoreContrast = meta.story({
  ...fromCase(NoteEditorCases.conflict),
  globals: { contrast: "more" },
});

Edited.test("Ctrl+S saves the draft", async ({ canvas, userEvent }) => {
  await userEvent.click(canvas.getByRole("textbox", { name: "Note" }));
  await userEvent.keyboard("{Control>}s{/Control}");
  await expect(await canvas.findByText("All changes saved")).toBeVisible();
});

Conflict.test(
  "Use the saved version replaces the draft",
  async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Use the saved version" })
    );
    await expect(canvas.getByRole("textbox", { name: "Note" })).toHaveValue(
      theirs.body
    );
    await expect(canvas.queryByRole("alert")).toBeNull();
  }
);

Conflict.test(
  "Keep my version saves the draft",
  async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Keep my version" })
    );
    await expect(await canvas.findByText("All changes saved")).toBeVisible();
  }
);

Conflict.test(
  "shows every tag Keep my version would overwrite",
  async ({ canvas }) => {
    const tags = canvas.getByRole("list", { name: "Tags" });
    await expect(tags).toHaveTextContent("shopping");
    await expect(tags).toHaveTextContent("urgent");
  }
);

TagNotAdded.test(
  "Enter adds the tag and the status catches up",
  async ({ canvas, canvasElement, userEvent }) => {
    const status = saveStatus(canvasElement);
    await expect(status).toHaveTextContent("Tag not added yet");
    await userEvent.click(canvas.getByRole("combobox", { name: "Tags" }));
    await userEvent.keyboard("{Enter}");
    await expect(
      await canvas.findByRole("button", { name: "Remove tag urgent" })
    ).toBeVisible();
    await expect(status).toHaveTextContent("Unsaved changes");
  }
);

LeavePrompt.test(
  "Stay hides the question and keeps the draft",
  async ({ canvas, userEvent }) => {
    await expect(canvas.getByText("Your changes aren't saved.")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Stay" }));
    await expect(canvas.queryByText("Your changes aren't saved.")).toBeNull();
    await expect(canvas.getByRole("textbox", { name: "Note" })).toHaveValue(
      "Oat milk"
    );
    await expect(canvas.getByRole("form", { name: "Edit note" })).toHaveFocus();
  }
);

LeavePrompt.test(
  "Leave without saving lets the navigation go",
  async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Leave without saving" })
    );
    await expect(canvas.queryByText("Your changes aren't saved.")).toBeNull();
  }
);

Offline.test(
  "says an offline change will save once back online, without a problem to fix",
  async ({ canvas, canvasElement }) => {
    await waitFor(() =>
      expect(saveStatus(canvasElement)).toHaveTextContent(
        "Offline. Saves when you're back online."
      )
    );
    await expect(canvas.queryByRole("alert")).toBeNull();
    await expect(canvas.getByRole("button", { name: "Save" })).toBeEnabled();
  }
);

KnownTags.test(
  "picks, creates and removes tags from the keyboard, keeping focus in the field",
  async ({ canvas, userEvent }) => {
    const field = canvas.getByRole("combobox", { name: "Tags" });
    await userEvent.click(field);
    await expect(field).toHaveAttribute("aria-expanded", "false");
    await userEvent.keyboard("ho");
    await expect(
      await canvas.findByRole("option", { name: "home" })
    ).toHaveAttribute("aria-selected", "false");
    await waitFor(() =>
      expect(canvas.getByRole("option", { name: "Create “ho”" })).toBeVisible()
    );
    await userEvent.keyboard("{Enter}");
    await expect(
      await canvas.findByRole("button", { name: "Remove tag home" })
    ).toBeVisible();
    await expect(field).toHaveValue("");
    await expect(field).toHaveAttribute("aria-expanded", "false");

    await userEvent.keyboard("Bike{Enter}");
    await expect(
      await canvas.findByRole("button", { name: "Remove tag bike" })
    ).toBeVisible();

    await userEvent.keyboard("{Backspace}");
    await waitFor(() =>
      expect(
        canvas.queryByRole("button", { name: "Remove tag shopping" })
      ).toBeNull()
    );
    await expect(field).toHaveFocus();
  }
);

PickingTags.test(
  "lists the matching tags with the one to create last",
  async ({ canvas }) => {
    const options = await canvas.findAllByRole("option");
    await expect(options.map((option) => option.textContent)).toEqual([
      "home",
      "home office",
      "Create “ho”",
    ]);
  }
);

Deleted.test(
  "offers to try again as well as the way back, and says the same if it's still gone",
  async ({ canvas, userEvent }) => {
    const panel = canvas.getByRole("alert");
    await expect(
      within(panel).getByRole("link", { name: "Back to all notes" })
    ).toBeVisible();
    await userEvent.click(
      within(panel).getByRole("button", { name: "Try again" })
    );
    await expect(
      await canvas.findByText(/^This note was deleted on another device/)
    ).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "Note" })).toHaveValue(
      "Oat milk"
    );
  }
);

BroughtBack.test(
  "saves a note that was brought back since",
  async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
    await expect(await canvas.findByText("All changes saved")).toBeVisible();
    await expect(canvas.queryByRole("alert")).toBeNull();
  }
);
