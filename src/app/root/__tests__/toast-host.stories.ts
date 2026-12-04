import { expect, type screen, waitFor } from "storybook/test";

import { ToastHostCases } from "./toast-host.cases.ts";

import { fromCase } from "#.storybook/cases";
import preview from "#.storybook/preview";

const meta = preview.meta({ title: "app/root/ToastHost" });

export const Empty = meta.story(fromCase(ToastHostCases.empty));
export const DeletedNote = meta.story(fromCase(ToastHostCases.deletedNote));
export const DeletedNoteAndTag = meta.story(
  fromCase(ToastHostCases.deletedNoteAndTag)
);
export const UndoFailed = meta.story(fromCase(ToastHostCases.undoFailed));
export const Unreachable = meta.story(fromCase(ToastHostCases.unreachable));
export const DeletingNote = meta.story(fromCase(ToastHostCases.deletingNote));
export const DeleteFailed = meta.story(fromCase(ToastHostCases.deleteFailed));

DeletingNote.test(
  "offers Undo while the delete is still on its way, and holds it until then",
  async ({ canvas, userEvent }) => {
    const undo = await canvas.findByRole("button", { name: "Undo" });
    await userEvent.click(undo);
    await expect(undo).toHaveAttribute("aria-disabled", "true");
    const toast = canvas.getByRole("dialog", { name: "Deleted “Groceries”." });
    await waitFor(() => expect(toast).toBeVisible());
  }
);

DeleteFailed.test(
  "offers no Undo for a delete that failed",
  async ({ canvas }) => {
    await canvas.findByRole("dialog", {
      name: "Couldn't delete “Groceries”. Try again.",
    });
    await expect(canvas.queryByRole("button", { name: "Undo" })).toBeNull();
  }
);

const colorOf = (element: Element) => getComputedStyle(element).color;

DeleteFailed.test(
  "colours an error toast's title when the title is the error",
  async ({ canvas }) => {
    const message = await canvas.findByText(
      "Couldn't delete “Groceries”. Try again."
    );
    const body = getComputedStyle(document.body).color;
    await waitFor(() => expect(colorOf(message)).not.toBe(body));
  }
);

UndoFailed.test(
  "colours only the error when an undo fails, not the title",
  async ({ canvas }) => {
    const title = await canvas.findByText("Deleted “Groceries”.");
    const error = canvas.getByText("Couldn't bring the note back. Try again.");
    await waitFor(() => expect(colorOf(error)).not.toBe(colorOf(title)));
    await expect(colorOf(title)).toBe(getComputedStyle(document.body).color);
  }
);

DeletedNote.test(
  "says what was deleted and offers Undo",
  async ({ canvas }) => {
    const toast = await canvas.findByRole("dialog", {
      name: "Deleted “Groceries”.",
    });
    await waitFor(() => expect(toast).toBeVisible());
    await expect(canvas.getByRole("button", { name: "Undo" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Dismiss" })).toBeVisible();
  }
);

DeletedNote.test(
  "reaches Undo from the keyboard",
  async ({ canvas, userEvent }) => {
    const toast = await canvas.findByRole("dialog", {
      name: "Deleted “Groceries”.",
    });
    await userEvent.keyboard("{F6}");
    await waitFor(() =>
      expect(canvas.getByLabelText("Notifications")).toHaveFocus()
    );
    await userEvent.tab();
    await expect(toast).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Undo" })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Dismiss" })).toHaveFocus();
  }
);

Unreachable.test(
  "says plainly when the note can't come back, and keeps Undo",
  async ({ canvas, userEvent }) => {
    const toast = await canvas.findByRole("dialog", {
      name: "Deleted “Groceries”.",
    });
    await waitFor(() => expect(toast).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await waitFor(() =>
      expect(toast).toHaveAccessibleDescription(
        "Couldn't bring the note back. Try again."
      )
    );
    await expect(canvas.getByRole("button", { name: "Undo" })).toBeVisible();
  }
);

const shownTips = (canvas: { queryAllByText: typeof screen.queryAllByText }) =>
  canvas
    .queryAllByText("Dismiss")
    .filter((tip) => tip.checkVisibility())
    .map((tip) => tip.textContent);

DeletedNote.test(
  "names its Dismiss button in a tooltip on keyboard focus",
  async ({ canvas }) => {
    const dismiss = await canvas.findByRole("button", { name: "Dismiss" });
    await expect(shownTips(canvas)).toEqual([]);
    dismiss.focus();
    await waitFor(() => expect(shownTips(canvas)).toEqual(["Dismiss"]));
  }
);
