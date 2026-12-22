import { expect } from "storybook/test";

import { PinButtonCases } from "./pin-button.cases.ts";

import { fromCase } from "#.storybook/cases";
import preview from "#.storybook/preview";

const meta = preview.meta({ title: "features/toggle-pin/PinButton" });

export const Unpinned = meta.story(fromCase(PinButtonCases.unpinned));
export const Pinned = meta.story(fromCase(PinButtonCases.pinned));
export const Pending = meta.story(fromCase(PinButtonCases.pending));

const groceries = { name: "Pin Groceries" };

const fill = (button: HTMLElement) =>
  getComputedStyle(button.querySelector("svg")!).fillOpacity;

Unpinned.test(
  "says it isn't pressed, with an empty pin",
  async ({ canvas }) => {
    const pin = canvas.getByRole("button", groceries);
    await expect(pin).toHaveAttribute("aria-pressed", "false");
    await expect(pin).not.toHaveAttribute("aria-busy");
    await expect(fill(pin)).toBe("0");
  }
);

Pinned.test("says it's pressed, with a filled pin", async ({ canvas }) => {
  const pin = canvas.getByRole("button", groceries);
  await expect(pin).toHaveAttribute("aria-pressed", "true");
  await expect(fill(pin)).toBe("1");
});

Pending.test(
  "says it's busy but stays clickable while a pin is on its way",
  async ({ canvas }) => {
    const pin = canvas.getByRole("button", groceries);
    await expect(pin).toHaveAttribute("aria-busy", "true");
    await expect(pin).toBeEnabled();
  }
);
