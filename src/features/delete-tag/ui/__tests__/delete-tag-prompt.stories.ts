import { expect, waitFor } from "storybook/test";

import { DeleteTagPromptCases } from "./delete-tag-prompt.cases.ts";

import { fromCase } from "#.storybook/cases";
import preview from "#.storybook/preview";

const meta = preview.meta({ title: "features/delete-tag/DeleteTagPrompt" });

export const Open = meta.story(fromCase(DeleteTagPromptCases.open));
export const OpenOne = meta.story(fromCase(DeleteTagPromptCases.openOne));

Open.test(
  "takes focus and says how many notes lose the tag",
  async ({ canvas }) => {
    const question = canvas.getByRole("group", {
      name: "Delete the tag “shopping”?",
    });
    await waitFor(() => expect(question).toHaveFocus());
    const count = await canvas.findByText(
      "3 notes have this tag. The notes won't be deleted."
    );
    await expect(count).toBeVisible();
    await expect(question).toHaveAccessibleDescription(count.textContent);
  }
);

OpenOne.test("speaks of one note in the singular", async ({ canvas }) => {
  await expect(
    await canvas.findByText("1 note has this tag. The note won't be deleted.")
  ).toBeVisible();
});
