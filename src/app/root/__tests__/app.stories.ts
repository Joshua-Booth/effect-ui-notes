import { expect, type screen, waitFor, within } from "storybook/test";
import { page } from "vitest/browser";

import { AppCases } from "./app.cases.ts";

import { fromCase } from "#.storybook/cases";
import { offlineBrowser } from "#.storybook/offline";
import { defaultViewport } from "#.storybook/overflow";
import preview from "#.storybook/preview";

const meta = preview.meta({
  title: "app/App",
  parameters: { layout: "fullscreen" },
});

export const Index = meta.story(fromCase(AppCases.index));
export const OfflineInALongerLanguage = meta.story({
  ...fromCase(AppCases.index),
  beforeEach: offlineBrowser,
  globals: { locale: "en-XA" },
});
export const NothingPinned = meta.story(fromCase(AppCases.nothingPinned));
export const ServerGoesDown = meta.story(fromCase(AppCases.serverGoesDown));
export const CannotRestore = meta.story(fromCase(AppCases.cannotRestore));
export const SlowRestore = meta.story(fromCase(AppCases.slowRestore));
export const PendingCreate = meta.story(fromCase(AppCases.pendingCreate));
export const Note = meta.story(fromCase(AppCases.note));
export const NotFound = meta.story(fromCase(AppCases.notFound));
export const Tagged = meta.story(fromCase(AppCases.tagged));
export const TaggedMixedCase = meta.story(fromCase(AppCases.taggedMixedCase));
export const SidebarClosed = meta.story(fromCase(AppCases.sidebarClosed));

// Chromium moves focus off a button that turns disabled at its next rendering step, not at once.
const afterNextPaint = () =>
  new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  );

const atWidth = async (width: number, check: () => Promise<void>) => {
  await page.viewport(width, defaultViewport.height);
  try {
    await check();
  } finally {
    await page.viewport(defaultViewport.width, defaultViewport.height);
  }
};

const sidebarToggle = { name: "Sidebar" };
const tagNav = { name: "Notes by tag" };

Index.test(
  "hides the sidebar and moves the list to the middle at the same width, then brings it back",
  async ({ canvas, userEvent }) => {
    const toggle = await canvas.findByRole("button", sidebarToggle);
    const nav = await canvas.findByRole("navigation", tagNav);
    const list = await canvas.findByRole("list", { name: "All notes" });
    const room = canvas.getByRole("main").getBoundingClientRect();
    const width = list.getBoundingClientRect().width;
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(nav).toBeVisible();

    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(nav).not.toBeVisible());
    await waitFor(async () => {
      const box = list.getBoundingClientRect();
      await expect(box.width).toBeCloseTo(width, 0);
      await expect(box.left - room.left).toBeCloseTo(room.right - box.right, 0);
    });

    await userEvent.click(toggle);
    await waitFor(() => expect(nav).toBeVisible());
    await expect(toggle).toHaveFocus();
  }
);

Note.test(
  "hides and shows the sidebar with ⌘\\ or Ctrl+\\ while typing, without typing a backslash",
  async ({ canvas, userEvent }) => {
    const toggle = await canvas.findByRole("button", sidebarToggle);
    const body = await canvas.findByRole("textbox", { name: "Note" });
    const text = (body as HTMLTextAreaElement).value;
    await userEvent.click(body);

    await userEvent.keyboard("{Meta>}\\{/Meta}");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(body).toHaveFocus();

    await userEvent.keyboard("{Control>}\\{/Control}");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await expect(body).toHaveValue(text);
  }
);

Index.test(
  "moves focus to the Sidebar button when the shortcut hides the sidebar around it",
  async ({ canvas, userEvent }) => {
    const tag = await canvas.findByRole("link", { name: "shopping, 1 note" });
    tag.focus();
    await userEvent.keyboard("{Meta>}\\{/Meta}");
    const toggle = canvas.getByRole("button", sidebarToggle);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toHaveFocus();
  }
);

Index.test(
  "shows the shortcut in the Sidebar button's tooltip, and names it for screen readers",
  async ({ canvas, userEvent }) => {
    const toggle = await canvas.findByRole("button", sidebarToggle);
    await expect(toggle).toHaveAttribute("aria-keyshortcuts", "Meta+\\");
    await userEvent.hover(toggle);
    await waitFor(() =>
      expect(
        canvas
          .queryAllByText("Sidebar")
          .filter((tip) => tip.checkVisibility())
          .map((tip) => tip.textContent)
      ).toEqual(["Sidebar⌘\\"])
    );
  }
);

SidebarClosed.test(
  "starts with the sidebar hidden, from screen readers too, when it was hidden last time",
  async ({ canvas }) =>
    atWidth(1024, async () => {
      await expect(
        await canvas.findByRole("button", sidebarToggle)
      ).toHaveAttribute("aria-expanded", "false");
      await canvas.findByRole("list", { name: "All notes" });
      await expect(canvas.queryByRole("navigation", tagNav)).toBeNull();
    })
);

SidebarClosed.test(
  "keeps the row of tags on a narrow screen, which has no sidebar to hide",
  async ({ canvas }) =>
    atWidth(414, async () => {
      const nav = await canvas.findByRole("navigation", tagNav);
      await expect(nav).toBeVisible();
      await expect(nav.getBoundingClientRect().width).toBeGreaterThan(300);
      await expect(canvas.queryByRole("button", sidebarToggle)).toBeNull();
    })
);

NotFound.test("has no sidebar to hide", async ({ canvas }) =>
  atWidth(1024, async () => {
    await canvas.findByRole("heading", { level: 1 });
    await expect(canvas.queryByRole("button", sidebarToggle)).toBeNull();
  })
);

Index.test(
  "deletes from a row's menu at once, and moves focus to the next note",
  async ({ canvas, userEvent }) => {
    const actions = await canvas.findByRole("button", {
      name: "Actions for Groceries",
    });
    actions.focus();
    await userEvent.keyboard("{Enter}");
    const remove = await canvas.findByRole("menuitem", { name: "Delete" });
    await waitFor(() =>
      expect(getComputedStyle(remove).pointerEvents).not.toBe("none")
    );
    await userEvent.click(remove);
    await expect(canvas.queryByRole("link", { name: /^Groceries/ })).toBeNull();
    await waitFor(() =>
      expect(
        canvas.getByRole("link", { name: /^Trip to Wellington/ })
      ).toHaveFocus()
    );
    const toast = await canvas.findByRole("dialog", {
      name: "Deleted “Groceries”.",
    });
    await waitFor(() => expect(toast).toBeVisible());
  }
);

NothingPinned.test(
  "pins from the menu at once, and keeps focus on the button as the note moves",
  async ({ canvas, userEvent }) => {
    const trigger = await canvas.findByRole("button", {
      name: "Actions for Reading list",
    });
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
  "puts a failed pin back, says so, and keeps the list when it can't reload",
  async ({ canvas, userEvent }) => {
    const trigger = await canvas.findByRole("button", {
      name: "Actions for Reading list",
    });
    trigger.focus();
    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(canvas.getByRole("menuitem", { name: "Pin" })).toHaveFocus()
    );
    await userEvent.keyboard("{Enter}");
    const failure = await canvas.findByRole("dialog", {
      name: "Couldn't update the pin. Try again.",
    });
    await waitFor(() => expect(failure).toBeVisible());
    await expect(
      canvas.getByText(
        "Couldn't refresh your notes, so this list may be out of date."
      )
    ).toBeVisible();
    await expect(canvas.queryByRole("heading", { name: "Pinned" })).toBeNull();
    await expect(canvas.getByRole("list", { name: "All notes" })).toBeVisible();
    await expect(
      canvas.getByRole("link", { name: "travel, 1 note" })
    ).toBeVisible();
  }
);

const deleteGroceries = async (
  canvas: Pick<typeof screen, "findByRole">,
  userEvent: {
    readonly click: (element: Element) => Promise<void>;
    readonly keyboard: (text: string) => Promise<void>;
  }
) => {
  const trigger = await canvas.findByRole("button", {
    name: "Actions for Groceries",
  });
  trigger.focus();
  await userEvent.keyboard("{ArrowDown}");
  const remove = await canvas.findByRole("menuitem", { name: "Delete" });
  await waitFor(() =>
    expect(getComputedStyle(remove).pointerEvents).not.toBe("none")
  );
  await userEvent.click(remove);
  const toast = await canvas.findByRole("dialog", {
    name: "Deleted “Groceries”.",
  });
  await waitFor(() => expect(toast).toBeVisible());
  return toast;
};

CannotRestore.test(
  "says plainly when the note can't come back, and keeps Undo",
  async ({ canvas, userEvent }) => {
    const toast = await deleteGroceries(canvas, userEvent);
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await waitFor(() =>
      expect(toast).toHaveAccessibleDescription(
        "Couldn't bring the note back. Try again."
      )
    );
    await expect(canvas.getByRole("button", { name: "Undo" })).toBeVisible();
  }
);

SlowRestore.test(
  "brings the note back even when the toast is dismissed and gone first",
  async ({ canvas, userEvent }) => {
    const toast = await deleteGroceries(canvas, userEvent);
    await userEvent.click(canvas.getByRole("button", { name: "Undo" }));
    await userEvent.click(canvas.getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(toast).not.toBeInTheDocument());
    await expect(canvas.queryByRole("link", { name: /^Groceries/ })).toBeNull();
    await expect(
      await canvas.findByRole("link", { name: /^Groceries/ }, { timeout: 3000 })
    ).toBeVisible();
  }
);

PendingCreate.test(
  "keeps the button's width and focus while the note is created",
  async ({ canvas, userEvent }) => {
    await userEvent.type(
      await canvas.findByRole("textbox", { name: "New note" }),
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

Note.test(
  "leaves for the list as soon as Delete is pressed",
  async ({ canvas, userEvent }) => {
    await userEvent.click(
      await canvas.findByRole("button", { name: "Delete Groceries" })
    );
    await expect(canvas.queryByRole("textbox", { name: "Title" })).toBeNull();
    await expect(canvas.queryByRole("link", { name: /^Groceries/ })).toBeNull();
  }
);

Note.test("shows the note in the editor", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("textbox", { name: "Title" })
  ).toHaveValue("Groceries");
});

NotFound.test(
  "shows the not-found page, named in the tab",
  async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { name: "Page not found" })
    ).toBeVisible();
    await waitFor(() => expect(document.title).toBe("Page not found · Notes"));
  }
);

TaggedMixedCase.test(
  "treats a tag in the URL the way the server does",
  async ({ canvas }) => {
    await expect(
      canvas.getByRole("heading", { level: 1, name: "Notes tagged “shopping”" })
    ).toBeVisible();
    await expect(
      await canvas.findByRole("link", { name: "shopping, 1 note" })
    ).toHaveAttribute("aria-current", "page");
  }
);

Index.test("declares the page's language and direction", async () => {
  await waitFor(() => expect(document.documentElement.dir).toBe("ltr"));
  await expect(document.documentElement.lang).toBe("en");
});

OfflineInALongerLanguage.test(
  "wraps a long offline notice inside the header instead of running past it",
  async ({ canvas }) => {
    const header = canvas.getByRole("banner");
    const status = within(header).getByRole("status");
    await waitFor(() => expect(status).not.toHaveTextContent(/^$/));
    await page.viewport(641, defaultViewport.height);
    header.style.width = "420px";
    try {
      const text = document.createRange();
      text.selectNodeContents(status);
      await expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(
        header.getBoundingClientRect().right
      );
    } finally {
      header.style.removeProperty("width");
      await page.viewport(defaultViewport.width, defaultViewport.height);
    }
  }
);
