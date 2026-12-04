import { expect, waitFor } from "storybook/test";

import { PinButtonCases } from "./pin-button.cases.ts";

import { fromCase } from "#.storybook/cases";
import preview from "#.storybook/preview";

const meta = preview.meta({ title: "features/toggle-pin/PinButton" });

export const Unpinned = meta.story(fromCase(PinButtonCases.unpinned));
export const Pinned = meta.story(fromCase(PinButtonCases.pinned));
export const Failed = meta.story(fromCase(PinButtonCases.failed));
export const Unreachable = meta.story(fromCase(PinButtonCases.unreachable));
export const Saving = meta.story(fromCase(PinButtonCases.saving));

Pinned.test("says it's pressed", async ({ canvas }) => {
  await expect(
    canvas.getByRole("button", { name: "Pin Groceries" })
  ).toHaveAttribute("aria-pressed", "true");
});

const fill = (button: HTMLElement) =>
  getComputedStyle(button.querySelector("svg")!).fillOpacity;

Saving.test(
  "fills the pin when pressed and empties it again",
  async ({ canvas, userEvent }) => {
    const pin = canvas.getByRole("button", { name: "Pin Groceries" });
    await expect(fill(pin)).toBe("0");
    await userEvent.click(pin);
    await waitFor(() => expect(fill(pin)).toBe("1"));
    await userEvent.click(pin);
    await waitFor(() => expect(fill(pin)).toBe("0"));
  }
);

Unreachable.test(
  "says so when the pin can't be saved",
  async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Pin Groceries" })
    );
    await expect(await canvas.findByRole("alert")).toHaveTextContent(
      "Couldn't update the pin. Try again."
    );
    await expect(
      canvas.getByRole("button", { name: "Pin Groceries" })
    ).toHaveAttribute("aria-pressed", "false");
  }
);

Saving.test(
  "flips at every click while the first save is still on its way",
  async ({ canvas, userEvent }) => {
    const pin = canvas.getByRole("button", { name: "Pin Groceries" });
    for (const pressed of ["true", "false", "true"]) {
      await userEvent.click(pin);
      await expect(pin).toHaveAttribute("aria-pressed", pressed);
    }
    await expect(pin).toHaveAttribute("aria-busy", "true");
    await expect(pin).toBeEnabled();
  }
);
