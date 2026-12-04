import { expect, screen, waitFor, within } from "storybook/test";

import { NotePageCases } from "./note-page.cases.ts";

import { fromCase } from "#.storybook/cases";
import { offlineBrowser } from "#.storybook/offline";
import { sidewaysOverflowAt } from "#.storybook/overflow";
import preview from "#.storybook/preview";

const meta = preview.meta({
  title: "pages/note/NotePage",
  parameters: { layout: "fullscreen" },
});

export const Loading = meta.story(fromCase(NotePageCases.loading));
export const LoadingFromList = meta.story(
  fromCase(NotePageCases.loadingFromList)
);
export const LoadingOtherPreview = meta.story(
  fromCase(NotePageCases.loadingOtherPreview)
);
export const Loaded = meta.story(fromCase(NotePageCases.loaded));
export const NotFound = meta.story(fromCase(NotePageCases.notFound));
export const Unavailable = meta.story(fromCase(NotePageCases.unavailable));
export const Offline = meta.story({
  ...fromCase(NotePageCases.offline),
  beforeEach: offlineBrowser,
});
export const OpenedFromTag = meta.story(fromCase(NotePageCases.openedFromTag));
export const WorstCase = meta.story(fromCase(NotePageCases.worstCase));

WorstCase.test(
  "never scrolls sideways with a long title and ten long tags",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("button", {
        name: "Remove tag a really long tag name number 09",
      })
    ).toBeVisible();
    await expect(await sidewaysOverflowAt([320, 768, 1280])).toEqual({
      320: 0,
      768: 0,
      1280: 0,
    });
  }
);

Loaded.test("shows where the note sits", async ({ canvas }) => {
  const trail = await canvas.findByRole("navigation", { name: "Breadcrumb" });
  await expect(
    within(trail).getByRole("link", { name: "All notes" })
  ).toHaveAttribute("href", "/");
  await expect(within(trail).getByText("Groceries")).toHaveAttribute(
    "aria-current",
    "page"
  );
  await expect(
    canvas.getByRole("link", { name: "All notes", current: true })
  ).toBeVisible();
});

OpenedFromTag.test(
  "leads back to the tag the note was opened from",
  async ({ canvas }) => {
    const trail = await canvas.findByRole("navigation", {
      name: "Breadcrumb",
    });
    await expect(
      within(trail).getByRole("link", { name: "shopping" })
    ).toHaveAttribute("href", "/?tag=shopping");
    await expect(
      await canvas.findByRole("link", { name: "shopping, 1 note" })
    ).toHaveAttribute("aria-current", "true");
  }
);

NotFound.test("names the problem the same way in the tab", async () => {
  await waitFor(() => expect(document.title).toBe("Note not found"));
});

Offline.test("names the offline state in the tab", async () => {
  await waitFor(() => expect(document.title).toBe("You're offline"));
});

NotFound.test("offers no retry for a note that's gone", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("link", { name: "All notes" })
  ).toBeVisible();
  await expect(canvas.queryByRole("button", { name: "Try again" })).toBeNull();
});

Unavailable.test("offers a retry", async ({ canvas }) => {
  await expect(
    await canvas.findByRole("button", { name: "Try again" })
  ).toBeVisible();
});

Offline.test(
  "says the note opens once back online, with nothing to retry",
  async ({ canvas }) => {
    await expect(
      await canvas.findByRole("heading", { name: "You're offline" })
    ).toBeVisible();
    await expect(
      canvas.getByText("This note will open when you're back online.")
    ).toBeVisible();
    await expect(
      canvas.queryByRole("button", { name: "Try again" })
    ).toBeNull();
  }
);

LoadingFromList.test(
  "draws the note from the list at once, and holds input until it loads",
  async ({ canvas }) => {
    const breadcrumb = canvas.getByRole("navigation", { name: "Breadcrumb" });
    await expect(within(breadcrumb).getByText("Groceries")).toBeVisible();
    const title = canvas.getByRole("textbox", { name: "Title" });
    await expect(title).toHaveValue("Groceries");
    await expect(title.closest("[inert]")).not.toBeNull();
    await expect(title.closest("[aria-busy]")).toHaveAttribute(
      "aria-busy",
      "true"
    );
    await expect(canvas.queryByText("Loading note…")).toBeNull();
  }
);

LoadingOtherPreview.test(
  "shows the skeleton when the list's note is a different one",
  async ({ canvas }) => {
    await expect(canvas.queryByRole("textbox", { name: "Title" })).toBeNull();
    await expect(
      canvas.queryByRole("navigation", { name: "Breadcrumb" })
    ).toBeNull();
  }
);

Loaded.test(
  "points the breadcrumb's separators the other way in a right-to-left language",
  async ({ canvas }) => {
    const breadcrumb = await canvas.findByRole("navigation", {
      name: "Breadcrumb",
    });
    const separator = breadcrumb.querySelector("svg")!;
    await expect(getComputedStyle(separator).transform).toBe("none");
    const { lang } = document.documentElement;
    document.documentElement.lang = "ar";
    try {
      await expect(getComputedStyle(separator).transform).toBe(
        "matrix(-1, 0, 0, 1, 0, 0)"
      );
    } finally {
      document.documentElement.lang = lang;
    }
  }
);

const shownTips = (canvas: { queryAllByText: typeof screen.queryAllByText }) =>
  canvas
    .queryAllByText(/^(Pin|Delete)$/)
    .filter((tip) => tip.checkVisibility())
    .map((tip) => tip.textContent);

Loaded.test(
  "names the pin and delete buttons in tooltips as focus moves between them",
  async ({ canvas, userEvent }) => {
    const pin = await canvas.findByRole("button", { name: /^Pin / });
    pin.focus();
    await waitFor(() => expect(shownTips(canvas)).toEqual(["Pin"]));
    await userEvent.tab();
    await expect(
      canvas.getByRole("button", { name: /^Delete / })
    ).toHaveFocus();
    await waitFor(() => expect(shownTips(canvas)).toEqual(["Delete"]));
  }
);
