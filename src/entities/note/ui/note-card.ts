import type { Renderer, View } from "effect/ui";
import type { Html } from "effect/ui/html";

import * as stylex from "@stylexjs/stylex";
import { DateTime } from "effect";

import type { NoteSummary } from "#shared/api";
import { type Elapsed, elapsed } from "#shared/i18n";
import { AppRoute } from "#shared/routes";
import {
  color,
  focus,
  fontSize,
  lineHeight,
  radius,
  space,
} from "#shared/tokens.stylex";
import { Skeleton, skeleton, states, sx, visuallyHidden } from "#shared/ui";

import { freshness } from "../model/freshness.ts";
import { t } from "./copy.ts";

interface NoteCardSlots<M, R> {
  readonly tags?: View.Children<M, R>;
  readonly action?: View.Content<M, R>;
  readonly listTag?: string | null;
  readonly now?: DateTime.Utc | null;
  readonly linkRef?: Renderer.Ref<HTMLAnchorElement>;
  readonly onOpen?: M;
  readonly highlighted?: boolean;
}

interface EditedText {
  readonly short: string;
  readonly long: string;
}

const relativeText = (
  since: Exclude<Elapsed, { unit: "now" | "date" }>
): EditedText => {
  const amount = -since.amount;

  switch (since.unit) {
    case "minute":
      return {
        short: t("shortMinute", { amount }),
        long: t("editedMinute", { amount }),
      };
    case "hour":
      return {
        short: t("shortHour", { amount }),
        long: t("editedHour", { amount }),
      };
    case "day":
      return {
        short: t("shortDay", { amount }),
        long: t("editedDay", { amount }),
      };
  }
};

const dateText = (when: Date, thisYear: boolean): EditedText =>
  thisYear
    ? {
        short: t("shortThisYear", { when }),
        long: t("editedThisYear", { when }),
      }
    : { short: t("shortDate", { when }), long: t("editedDate", { when }) };

const editedText = (
  updatedAt: DateTime.Utc,
  since: Elapsed | null
): EditedText => {
  const when = DateTime.toDateUtc(updatedAt);

  if (since === null) return dateText(when, false);
  if (since.unit === "now")
    return { short: t("justNow"), long: t("editedNow") };
  if (since.unit === "date") return dateText(when, since.thisYear);

  return relativeText(since);
};

const noteHref = (id: string, listTag: string | null | undefined) =>
  AppRoute.Note.href({
    params: { id },
    search: listTag == null ? {} : { tag: listTag },
  });

const edited = <M>(
  h: Html.H<M>,
  note: NoteSummary,
  now: DateTime.Utc | null
) => {
  const since = now === null ? null : elapsed(note.updatedAt, now);
  const text = editedText(note.updatedAt, since);
  return (
    h.time
      .attr("datetime", DateTime.formatIso(note.updatedAt))
      // oxlint-disable-next-line ui/no-title-attribute -- the date sits inside the card's link, which can't hold a focusable tooltip
      .attr(
        "title",
        t("editedExact", { when: DateTime.toDateUtc(note.updatedAt) })
      )
      .class(sx(styles.edited, styles[freshness(since)]))
      .children(
        h.span.attr("aria-hidden", "true").children(text.short),
        h.span.class(sx(visuallyHidden.root)).children(text.long)
      )
  );
};

const titleLine = <M>(
  h: Html.H<M>,
  note: NoteSummary,
  now: DateTime.Utc | null
) =>
  h.span
    .class(sx(styles.line, styles.titleLine))
    .children(
      h.span.class(sx(styles.title)).children(note.title),
      edited(h, note, now)
    );

const excerptLine = <M, R>(
  h: Html.H<M>,
  note: NoteSummary,
  tags: View.Children<M, R>
) =>
  h.span
    .class(sx(styles.line, styles.excerptLine))
    .children(
      h.span
        .class(sx(styles.excerpt))
        .children(note.excerpt === "" ? t("noText") : note.excerpt),
      note.tags.length > 0 && h.span.class(sx(styles.tags)).children(...tags)
    );

const noteLink = <M, R>(
  h: Html.H<M>,
  note: NoteSummary,
  { tags = [], now = null, listTag, linkRef, onOpen }: NoteCardSlots<M, R>
) => {
  const link = h.a
    .attr("href", noteHref(note.id, listTag))
    .class(sx(styles.link));
  const opened = onOpen === undefined ? link : link.on("click", onOpen);
  return (linkRef === undefined ? opened : opened.ref(linkRef)).children(
    titleLine(h, note, now),
    excerptLine(h, note, tags)
  );
};

export const NoteCard = <M, R = never>(
  h: Html.H<M>,
  note: NoteSummary,
  slots: NoteCardSlots<M, R> = {}
) =>
  h.div
    .class(
      sx(
        styles.row,
        states.hover,
        slots.highlighted === true && styles.highlighted
      )
    )
    .children(noteLink(h, note, slots), slots.action);

export const NoteCardSkeleton = <M>(h: Html.H<M>) =>
  h.div
    .class(sx(styles.row))
    .children(
      h.span
        .class(sx(styles.link))
        .children(
          Skeleton(h, skeleton.textBase, styles.titleWidth),
          Skeleton(h, skeleton.textSm, styles.excerptWidth)
        )
    );

const styles = stylex.create({
  titleWidth: { width: "40%" },
  excerptWidth: { width: "70%" },
  row: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    alignItems: "center",
    gap: space.xs,
    paddingInlineEnd: space.xs,
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  highlighted: {
    backgroundColor: color.surfaceSubtle,
  },
  link: {
    display: "flex",
    flexDirection: "column",
    gap: space.xxs,
    minWidth: 0,
    paddingBlock: space.md,
    paddingInline: space.md,
    borderRadius: "inherit",
    color: color.text,
    textDecoration: "none",
    outline: {
      default: "none",
      ":focus-visible": `${focus.width} solid ${color.focus}`,
    },
    outlineOffset: `calc(-1 * ${focus.width})`,
  },
  line: {
    display: "flex",
    alignItems: "baseline",
    gap: space.lg,
    minWidth: 0,
  },
  // Lining up two text sizes can make a line a fraction of a pixel taller.
  titleLine: {
    height: lineHeight.base,
  },
  excerptLine: {
    height: lineHeight.sm,
  },
  title: {
    flexGrow: 1,
    minWidth: 0,
    overflow: "hidden",
    fontSize: fontSize.base,
    fontWeight: 600,
    lineHeight: lineHeight.base,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  edited: {
    flexShrink: 0,
    fontSize: fontSize.sm,
    lineHeight: lineHeight.sm,
    whiteSpace: "nowrap",
  },
  fresh: {
    color: color.text,
    fontWeight: 500,
  },
  recent: {
    color: color.text,
  },
  old: {
    color: color.textMuted,
  },
  excerpt: {
    flexGrow: 1,
    overflow: "hidden",
    minWidth: 0,
    color: color.textMuted,
    fontSize: fontSize.sm,
    lineHeight: lineHeight.sm,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  tags: {
    display: "flex",
    flexShrink: 0,
    alignItems: "center",
    gap: space.md,
    minWidth: 0,
    maxWidth: "50%",
    color: color.textMuted,
    fontSize: fontSize.sm,
    whiteSpace: "nowrap",
  },
});
