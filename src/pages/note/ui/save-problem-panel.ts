import type { Html } from "effect/ui/html";

import * as stylex from "@stylexjs/stylex";

import { TagChip } from "#entities/tag";

import type { Note } from "#shared/api";
import { AppRoute } from "#shared/routes";
import { color, fontSize, radius, space } from "#shared/tokens.stylex";
import { button, link, sx } from "#shared/ui";

import { NoteEditorMessage } from "../model/messages.ts";
import { SaveProblem } from "../model/save-problem.ts";
import { t } from "./copy.ts";

type H = Html.H<NoteEditorMessage>;

export const SaveProblemPanel = (h: H, problem: SaveProblem) =>
  h.div
    .attr("role", "alert")
    .class(sx(styles.panel))
    .children(
      SaveProblem.match(problem, {
        Conflict: ({ current }) => conflict(h, current),
        Deleted: () => deleted(h),
        Unavailable: () => retry(h, t("unavailableTitle")),
        Failed: () => retry(h, t("failedTitle")),
      })
    );

const title = (h: H, text: string) =>
  h.p.class(sx(styles.title)).children(text);

const tryAgain = (h: H) =>
  h.div
    .class(sx(styles.actions))
    .children(
      button(h, "primary")
        .on("click", NoteEditorMessage.RequestedSave())
        .children(t("tryAgain"))
    );

const retry = (h: H, text: string) => [title(h, text), tryAgain(h)];

const deleted = (h: H) => [
  title(h, t("deletedTitle")),
  h.p.class(sx(styles.text)).children(t("deletedHint")),
  tryAgain(h),
  link(h, AppRoute.Index.href()).children(t("backToAll")),
];

const savedTags = (h: H, tags: ReadonlyArray<string>) =>
  tags.length === 0
    ? h.p.class(sx(styles.savedNoTags)).children(t("noTags"))
    : h.ul
        .attr("aria-label", t("tagsLabel"))
        .class(sx(styles.savedTags))
        .children(tags.map((tag) => h.li.key(tag).children(TagChip(h, tag))));

const savedVersion = (h: H, current: Note) =>
  h.blockquote
    .class(sx(styles.saved))
    .children(
      h.strong(current.title),
      h.p
        .class(sx(styles.savedBody))
        .children(current.body === "" ? t("noText") : current.body),
      savedTags(h, current.tags)
    );

const conflict = (h: H, current: Note) => [
  title(h, t("conflictTitle")),
  h.p.class(sx(styles.text)).children(t("savedVersion")),
  savedVersion(h, current),
  h.div
    .class(sx(styles.actions))
    .children(
      button(h, "primary")
        .on("click", NoteEditorMessage.ClickedKeepMine())
        .children(t("keepMine")),
      button(h, "secondary")
        .on("click", NoteEditorMessage.ClickedTakeTheirs())
        .children(t("useSaved"))
    ),
];

const styles = stylex.create({
  panel: {
    display: "flex",
    flexDirection: "column",
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.borderWarning,
    backgroundColor: color.surfaceWarning,
  },
  title: {
    margin: 0,
    fontWeight: 600,
  },
  text: {
    margin: 0,
    fontSize: fontSize.sm,
    color: color.textMuted,
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: space.sm,
    marginTop: space.xs,
  },
  saved: {
    margin: 0,
    paddingBlock: space.sm,
    paddingInline: space.md,
    borderInlineStartWidth: 3,
    borderInlineStartStyle: "solid",
    borderInlineStartColor: color.border,
    backgroundColor: color.surface,
    borderRadius: radius.sm,
  },
  savedBody: {
    margin: 0,
    marginTop: space.xs,
    whiteSpace: "pre-wrap",
    fontSize: fontSize.sm,
  },
  savedTags: {
    display: "flex",
    flexWrap: "wrap",
    gap: space.xs,
    margin: 0,
    marginTop: space.sm,
    padding: 0,
    listStyle: "none",
  },
  savedNoTags: {
    margin: 0,
    marginTop: space.sm,
    fontSize: fontSize.sm,
    color: color.textMuted,
  },
});
