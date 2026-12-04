import { expect, waitFor, within } from "storybook/test";
import { page } from "vitest/browser";

import { AppCases } from "./app.cases.ts";

import { fromCase } from "#.storybook/cases";
import { connectionReported, offlineBrowser } from "#.storybook/offline";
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
export const Note = meta.story(fromCase(AppCases.note));
export const NotFound = meta.story(fromCase(AppCases.notFound));
export const TaggedMixedCase = meta.story(fromCase(AppCases.taggedMixedCase));
export const SidebarClosed = meta.story(fromCase(AppCases.sidebarClosed));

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
    await connectionReported();
    const header = canvas.getByRole("banner");
    const status = within(header).getByRole("status");
    await expect(status).not.toHaveTextContent(/^$/);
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
