import { expect } from "storybook/test";

import { TagChipsCases } from "./tag-chip.cases.ts";

import { fromCase } from "#.storybook/cases";
import preview from "#.storybook/preview";

const meta = preview.meta({ title: "entities/tag/TagChip" });

export const Colours = meta.story(fromCase(TagChipsCases.colours));

const dotsBefore = (
  canvas: { getAllByText: (text: string) => HTMLElement[] },
  tag: string
) => canvas.getAllByText(tag).map((label) => label.firstElementChild);

Colours.test(
  "puts a decorative dot before a coloured tag's name, and a grey one in a label without a colour",
  async ({ canvas }) => {
    const [plainChip, plainLabel, plainRemovable] = dotsBefore(canvas, "plain");
    await expect(plainChip).toBeNull();
    await expect(plainRemovable).toBeNull();
    await expect(plainLabel).toHaveAttribute("aria-hidden", "true");
    const colours = {
      travel: "rgb(37, 99, 235)",
      white: "rgb(255, 255, 255)",
      black: "rgb(0, 0, 0)",
    };
    for (const [tag, rgb] of Object.entries(colours)) {
      const dots = dotsBefore(canvas, tag);
      await expect(dots).toHaveLength(3);
      for (const dot of dots) {
        await expect(dot).toHaveAttribute("aria-hidden", "true");
        await expect(getComputedStyle(dot!).backgroundColor).toBe(rgb);
        await expect(dot!.getBoundingClientRect().width).toBe(8);
      }
    }
    await expect(
      canvas.getByRole("button", { name: "Remove tag travel" })
    ).toBeVisible();
  }
);

const baselineOf = (label: HTMLElement) => {
  const name = label.lastChild!;
  const style = getComputedStyle(label);
  const context = document.createElement("canvas").getContext("2d")!;
  context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const range = document.createRange();
  range.selectNodeContents(name);
  return (
    range.getBoundingClientRect().top +
    context.measureText(name.textContent!).fontBoundingBoxAscent
  );
};

Colours.test(
  "sits every dot on its name's baseline, like a letter, so it neither sags below the line nor floats",
  async ({ canvas }) => {
    const labels = canvas
      .getAllByText(
        (_, element) =>
          element?.firstElementChild?.getAttribute("aria-hidden") === "true"
      )
      .filter((label) => label.lastChild?.nodeType === Node.TEXT_NODE);
    await expect(labels.length).toBeGreaterThan(3);
    for (const label of labels) {
      const dot = label.firstElementChild!.getBoundingClientRect();
      await expect(Math.abs(dot.bottom - baselineOf(label))).toBeLessThan(0.25);
    }
  }
);
