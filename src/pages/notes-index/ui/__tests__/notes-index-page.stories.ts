import { expect, screen, waitFor, within } from "storybook/test";

import { NotesIndexPageCases } from "./notes-index-page.cases.ts";

import { fromCase } from "#.storybook/cases";
import { sidewaysOverflowAt } from "#.storybook/overflow";
import preview from "#.storybook/preview";

const meta = preview.meta({
  title: "pages/notes-index/NotesIndexPage",
  parameters: { layout: "fullscreen" },
});

export const Loading = meta.story(fromCase(NotesIndexPageCases.loading));
export const Failed = meta.story(fromCase(NotesIndexPageCases.failed));
export const Empty = meta.story(fromCase(NotesIndexPageCases.empty));
export const List = meta.story(fromCase(NotesIndexPageCases.list));
export const WithPinned = meta.story(fromCase(NotesIndexPageCases.withPinned));
export const ServerGoesDown = meta.story(
  fromCase(NotesIndexPageCases.serverGoesDown)
);
export const Tagged = meta.story(fromCase(NotesIndexPageCases.tagged));
export const TaggedEmpty = meta.story(
  fromCase(NotesIndexPageCases.taggedEmpty)
);
export const WorstCase = meta.story(fromCase(NotesIndexPageCases.worstCase));

WorstCase.test(
  "never scrolls sideways, and shows two tags per note, or one on a narrow row",
  async ({ canvas }) => {
    const note = await canvas.findByRole("link", { name: /^Planning day/ });
    const shown = within(note)
      .getAllByText(/^a really long tag/)
      .filter((chip) => chip.checkVisibility());
    const wide = note.closest("ul")!.clientWidth > 520;
    await expect(shown).toHaveLength(wide ? 2 : 1);
    await expect(
      within(note).getByText(wide ? "+8 more" : "+9 more")
    ).toBeVisible();
    await expect(await sidewaysOverflowAt([320, 768, 1280])).toEqual({
      320: 0,
      768: 0,
      1280: 0,
    });
  }
);

const actionsFor = (title: string) => ({ name: `Actions for ${title}` });

const openMenu = async (
  canvas: { findByRole: typeof screen.findByRole },
  keyboard: (text: string) => Promise<void>,
  title: string
) => {
  const trigger = await canvas.findByRole("button", actionsFor(title));
  trigger.focus();
  await keyboard("{Enter}");
  await canvas.findByRole("menu");
  return trigger;
};

const menuItem = async (
  canvas: { findByRole: typeof screen.findByRole },
  name: string
) => {
  const item = await canvas.findByRole("menuitem", { name });
  await waitFor(() =>
    expect(getComputedStyle(item).pointerEvents).not.toBe("none")
  );
  return item;
};

WithPinned.test(
  "lists pinned notes first, under their own heading",
  async ({ canvas, userEvent }) => {
    const list = await canvas.findByRole("list", { name: "All notes" });
    const items = within(list).getAllByRole("listitem");
    await expect(items).toHaveLength(4);
    await expect(
      within(items[0]!).getByRole("heading", { name: "Pinned" })
    ).toBeVisible();
    await expect(
      within(items[1]!).getByRole("heading", { name: "Other notes" })
    ).toBeInTheDocument();

    await openMenu(canvas, userEvent.keyboard, "Groceries");
    const unpin = await menuItem(canvas, "Unpin");
    await waitFor(() => expect(unpin).toBeVisible());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull());
  }
);

List.test(
  "has no group headings when nothing is pinned",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("list", { name: "All notes" })
    ).toBeVisible();
    await expect(canvas.queryByRole("heading", { name: "Pinned" })).toBeNull();
  }
);

List.test(
  "opens the menu from the keyboard, and Escape puts focus back",
  async ({ canvas, userEvent }) => {
    const trigger = await canvas.findByRole("button", actionsFor("Groceries"));
    await expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    const menu = await canvas.findByRole("menu");
    await expect(within(menu).getAllByRole("menuitem")).toHaveLength(2);
    await waitFor(() =>
      expect(within(menu).getByRole("menuitem", { name: "Pin" })).toHaveFocus()
    );
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(
        within(menu).getByRole("menuitem", { name: "Delete" })
      ).toHaveFocus()
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull());
    await expect(trigger).toHaveFocus();
  }
);

const shownTips = (canvas: { queryAllByText: typeof screen.queryAllByText }) =>
  canvas
    .queryAllByText("Actions")
    .filter((tip) => tip.checkVisibility())
    .map((tip) => tip.textContent);

List.test(
  "opens a row's menu right under its button",
  async ({ canvas, userEvent }) => {
    const trigger = await openMenu(canvas, userEvent.keyboard, "Groceries");
    const menu = await canvas.findByRole("menu");
    await waitFor(async () => {
      const button = trigger.getBoundingClientRect();
      const popup = menu.getBoundingClientRect();
      await expect(popup.top - button.bottom).toBeGreaterThanOrEqual(0);
      await expect(popup.top - button.bottom).toBeLessThan(16);
      await expect(Math.abs(popup.right - button.right)).toBeLessThan(2);
    });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull());
  }
);

List.test(
  "names a row's ⋯ button in a tooltip on keyboard focus, and hides it for the menu and on Escape",
  async ({ canvas, userEvent }) => {
    const trigger = await canvas.findByRole("button", actionsFor("Groceries"));
    trigger.focus();
    await waitFor(() => expect(shownTips(canvas)).toEqual(["Actions"]));

    await userEvent.keyboard("{ArrowDown}");
    await canvas.findByRole("menu");
    await expect(shownTips(canvas)).toEqual([]);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull());

    await waitFor(() => expect(shownTips(canvas)).toEqual(["Actions"]));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(shownTips(canvas)).toEqual([]));
    await expect(trigger).toHaveFocus();
  }
);

List.test(
  "shows the tooltip once the pointer rests on a row's ⋯ button",
  async ({ canvas, userEvent }) => {
    const trigger = await canvas.findByRole("button", actionsFor("Groceries"));
    await userEvent.hover(trigger);
    await expect(shownTips(canvas)).toEqual([]);
    await waitFor(() => expect(shownTips(canvas)).toEqual(["Actions"]), {
      timeout: 2000,
    });
    await userEvent.unhover(trigger);
    await waitFor(() => expect(shownTips(canvas)).toEqual([]));
  }
);

const background = (element: Element) => {
  const { backgroundColor, backgroundImage } = getComputedStyle(element);
  return `${backgroundColor} ${backgroundImage}`;
};

List.test(
  "keeps a row highlighted while its menu is open, with the open button darker still",
  async ({ canvas, userEvent }) => {
    const rowOf = async (name: RegExp) =>
      (await canvas.findByRole("link", { name })).parentElement!;
    const row = await rowOf(/^Groceries/);
    const otherRow = await rowOf(/^Trip/);
    const trigger = await openMenu(canvas, userEvent.keyboard, "Groceries");
    await waitFor(() => expect(background(row)).not.toBe(background(otherRow)));
    await expect(background(trigger)).not.toBe("rgba(0, 0, 0, 0) none");
    await expect(background(trigger)).not.toBe(background(row));

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull());
    await expect(background(row)).toBe(background(otherRow));
  }
);

List.test(
  "pins from the menu at once, and keeps focus on the button as the note moves",
  async ({ canvas, userEvent }) => {
    const trigger = await canvas.findByRole(
      "button",
      actionsFor("Reading list")
    );
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(canvas.getByRole("menuitem", { name: "Pin" })).toHaveFocus()
    );
    await userEvent.keyboard("{Enter}");
    await waitFor(() =>
      expect(
        canvas.getByRole("heading", { name: "Pinned" }).closest("li")
      ).toContainElement(trigger)
    );
    await waitFor(() => expect(trigger).toHaveFocus());

    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(canvas.getByRole("menuitem", { name: "Unpin" })).toHaveFocus()
    );
    await userEvent.keyboard("{Enter}");
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "Pinned" })).toBeNull()
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  }
);

ServerGoesDown.test(
  "puts a failed pin back and keeps the list when it can't reload",
  async ({ canvas, userEvent }) => {
    await openMenu(canvas, userEvent.keyboard, "Reading list");
    await userEvent.click(await menuItem(canvas, "Pin"));
    await expect(
      await canvas.findByText(
        "Couldn't refresh your notes, so this list may be out of date."
      )
    ).toBeVisible();
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "Pinned" })).toBeNull()
    );
    await expect(canvas.getByRole("list", { name: "All notes" })).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: "travel, 1 note" })
    ).toBeVisible();
  }
);

Tagged.test("shows only notes with the tag", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("heading", { name: "Notes tagged “travel”" })
  ).toBeVisible();
  await expect(
    await canvas.findByRole("link", { name: /Trip to Wellington/ })
  ).toBeVisible();
  await expect(canvas.queryByRole("link", { name: /Groceries/ })).toBeNull();
});

Tagged.test(
  "offers the tag's colours in its menu, with the current one ticked",
  async ({ canvas, userEvent }) => {
    const openTagMenu = async () => {
      const trigger = await canvas.findByRole("button", {
        name: "Tag options",
      });
      trigger.focus();
      await userEvent.keyboard("{Enter}");
      return canvas.findByRole("menu");
    };
    const menu = await openTagMenu();
    const colours = within(menu).getByRole("group", { name: "Colour" });
    await expect(within(colours).getAllByRole("menuitemradio")).toHaveLength(8);
    await expect(
      within(colours).getByRole("menuitemradio", { name: "No colour" })
    ).toHaveAttribute("aria-checked", "true");

    const green = within(colours).getByRole("menuitemradio", {
      name: "Green",
    });
    await waitFor(() =>
      expect(getComputedStyle(green).pointerEvents).not.toBe("none")
    );
    await userEvent.click(green);
    await waitFor(() => expect(canvas.queryByRole("menu")).toBeNull());

    const reopened = await openTagMenu();
    await expect(
      within(reopened).getByRole("menuitemradio", { name: "Green" })
    ).toHaveAttribute("aria-checked", "true");
  }
);
