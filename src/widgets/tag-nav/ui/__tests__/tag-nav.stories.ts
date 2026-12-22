import { expect, waitFor } from "storybook/test";
import { userEvent } from "vitest/browser";

import { TagNavCases } from "./tag-nav.cases.ts";

import { fromCase } from "#.storybook/cases";
import preview from "#.storybook/preview";

const meta = preview.meta({ title: "widgets/tag-nav/TagNav" });

export const Loading = meta.story(fromCase(TagNavCases.loading));
export const Failed = meta.story(fromCase(TagNavCases.failed));
export const Empty = meta.story(fromCase(TagNavCases.empty));
export const AllNotes = meta.story(fromCase(TagNavCases.allNotes));
export const OneTag = meta.story(fromCase(TagNavCases.oneTag));
export const OnANote = meta.story(fromCase(TagNavCases.onANote));
export const WithColours = meta.story(fromCase(TagNavCases.withColours));
export const FarAlong = meta.story({
  ...fromCase(TagNavCases.farAlong),
  globals: { viewport: { value: "mobile2", isRotated: false } },
});

AllNotes.test("names each tag with its count", async ({ canvas }) => {
  const names = ["home", "shopping", "summer", "travel"].map(
    (tag) => `${tag}, 1 note`
  );
  for (const name of names) {
    await expect(await canvas.findByRole("link", { name })).toBeVisible();
  }
  await expect(canvas.getByRole("link", { name: "All notes" })).toHaveAttribute(
    "aria-current",
    "page"
  );
});

OneTag.test("marks the open tag as the current page", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("link", { name: "travel, 1 note" })
  ).toHaveAttribute("aria-current", "page");
});

OneTag.test(
  "shows hover on the open tag, over its fill",
  async ({ canvas }) => {
    const current = await canvas.findByRole("link", { name: "travel, 1 note" });
    const tint = () => getComputedStyle(current).backgroundImage;
    await expect(tint()).toBe("none");
    await userEvent.hover(current);
    await waitFor(() => expect(tint()).toContain("linear-gradient"));
  }
);

OnANote.test(
  "marks the list a note was opened from, but not as the page",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("link", { name: "travel, 1 note" })
    ).toHaveAttribute("aria-current", "true");
    await expect(
      canvas.getByRole("link", { name: "All notes" })
    ).not.toHaveAttribute("aria-current");
  }
);

WithColours.test(
  "puts a decorative dot in the tag's colour before its name, with the names lined up",
  async ({ canvas }) => {
    const colours = {
      travel: "rgb(37, 99, 235)",
      home: "rgb(255, 255, 255)",
      shopping: "rgb(0, 0, 0)",
    };
    for (const [tag, rgb] of Object.entries(colours)) {
      const link = await canvas.findByRole("link", { name: `${tag}, 1 note` });
      const dot = link.querySelector<HTMLElement>("[style]");
      await expect(dot).toHaveAttribute("aria-hidden", "true");
      await expect(getComputedStyle(dot!).backgroundColor).toBe(rgb);
    }
    const summer = canvas.getByRole("link", { name: "summer, 1 note" });
    await expect(summer.querySelector("[style]")).toBeNull();
    const nameStart = (tag: string) =>
      canvas.getByText(tag, { selector: "span" }).getBoundingClientRect().left;
    await expect(nameStart("summer")).toBe(nameStart("travel"));
  }
);

FarAlong.test(
  "scrolls the phone row so the current tag shows, even when it starts off the edge",
  async ({ canvas }) => {
    const current = await canvas.findByRole("link", {
      name: "travel, 1 note",
    });
    const row = canvas.getByRole("navigation", { name: "Notes by tag" });
    await expect(row.scrollWidth).toBeGreaterThan(row.clientWidth);
    await waitFor(async () => {
      const shown = row.getBoundingClientRect();
      const link = current.getBoundingClientRect();
      await expect(link.left).toBeGreaterThanOrEqual(shown.left);
      await expect(link.right).toBeLessThanOrEqual(shown.right);
    });
  }
);
