import * as stylex from "@stylexjs/stylex";
import { Option, Schema, Stream } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Component, Subscription, UiSchema } from "effect/ui";
import { Html, HtmlCommand } from "effect/ui/html";

import { TagDot } from "#entities/tag";

import { ListTags, RefreshNotes, type TagSummary } from "#shared/api";
import { formatCount } from "#shared/i18n";
import { AppRoute } from "#shared/routes";
import {
  color,
  focus,
  fontSize,
  lineHeight,
  radius,
  space,
} from "#shared/tokens.stylex";
import {
  Loading,
  Skeleton,
  skeleton,
  states,
  sx,
  visuallyHidden,
} from "#shared/ui";

import { t } from "./copy.ts";

const TagNavMessage = UiSchema.TaggedEnum({
  ClickedRetry: {},
  ListedCurrentTag: {},
});
type H = Html.H<typeof TagNavMessage.Type>;

const Current = Schema.Union([
  Schema.Literals(["allNotes"]),
  Schema.Struct({ tag: Schema.String }),
]);
export type Current = typeof Current.Type;

const Page = Schema.Literals(["list", "note"]);
export type Page = typeof Page.Type;

const marks = { list: "page", note: "true" } as const;
type Mark = (typeof marks)[Page] | undefined;

const mark = (isCurrent: boolean, page: Page): Mark =>
  isCurrent ? marks[page] : undefined;

interface Where {
  readonly current: Current;
  readonly page: Page;
}

const navLink = (
  h: H,
  options: {
    readonly href: string;
    readonly mark: Mark;
    readonly label: string;
  }
) =>
  h.a
    .attr("href", options.href)
    .attr("aria-current", options.mark)
    .class(
      sx(
        styles.link,
        states.layer,
        options.mark !== undefined && styles.current
      )
    )
    .children(h.span.class(sx(styles.label)).children(options.label));

// Once any tag has a colour, a tag without one keeps the dot's space, so
// every name in the column starts at the same place. The narrow strip runs
// sideways, so there's nothing to line up there.
const tagMarker = (h: H, color: string | null, indent: boolean) => {
  if (color !== null) return TagDot(h, color, styles.dot);
  return (
    indent && h.span.attr("aria-hidden", "true").class(sx(styles.dotSpace))
  );
};

const CurrentTag = Html.ref("TagNav.currentTag", "a");

const tagAnchor = (h: H, tagMark: Mark) =>
  tagMark === undefined ? h.a : h.a.ref(CurrentTag);

const tagLink = (h: H, tag: TagSummary, tagMark: Mark, indent: boolean) =>
  tagAnchor(h, tagMark)
    .attr("href", AppRoute.Index.href({ search: { tag: tag.name } }))
    .attr("aria-current", tagMark)
    .class(
      sx(styles.link, states.layer, tagMark !== undefined && styles.current)
    )
    .children(
      h.span
        .class(sx(styles.name))
        .children(
          tagMarker(h, tag.color, indent),
          h.span
            .attr("aria-hidden", "true")
            .class(sx(styles.label))
            .children(tag.name)
        ),
      h.span
        .attr("aria-hidden", "true")
        .class(sx(styles.count))
        .children(formatCount(tag.count)),
      h.span
        .class(sx(visuallyHidden.root))
        .children(t("tag", { tag: tag.name, count: tag.count }))
    );

const isCurrentTag = (current: Current, tag: TagSummary) =>
  typeof current === "object" && current.tag === tag.name;

const tagItems = (h: H, tags: ReadonlyArray<TagSummary>, where: Where) => {
  const indent = tags.some(({ color }) => color !== null);
  return tags.map((tag) =>
    h.li
      .key(tag.name)
      .children(
        tagLink(
          h,
          tag,
          mark(isCurrentTag(where.current, tag), where.page),
          indent
        )
      )
  );
};

const tagsSkeleton = (h: H) =>
  Loading(h, {
    label: t("loading"),
    shapes: [
      h.div.class(sx(styles.list)).children(
        [0, 1, 2].map((i) =>
          h.div
            .key(String(i))
            .class(sx(styles.link))
            .children(Skeleton(h, skeleton.textSm, styles.boneWidth))
        )
      ),
    ],
  });

const tagsState = (
  h: H,
  result: AsyncResult.AsyncResult<ReadonlyArray<TagSummary>, unknown>,
  where: Where
) =>
  AsyncResult.match(result, {
    onInitial: () => tagsSkeleton(h),
    onFailure: ({ previousSuccess }) =>
      Option.match(previousSuccess, {
        onSome: ({ value: tags }) => tagList(h, tags, where),
        onNone: () => tagsFailure(h),
      }),
    onSuccess: ({ value: tags }) => tagList(h, tags, where),
  });

const tagsFailure = (h: H) =>
  h.p
    .class(sx(styles.note))
    .children(
      t("failed"),
      " ",
      h.button
        .attr("type", "button")
        .class(sx(styles.retry))
        .on("click", TagNavMessage.ClickedRetry())
        .children(t("tryAgain"))
    );

const tagList = (h: H, tags: ReadonlyArray<TagSummary>, where: Where) =>
  tags.length === 0
    ? h.p.class(sx(styles.note)).children(t("empty"))
    : h.ul.class(sx(styles.list)).children(tagItems(h, tags, where));

const listedTag = (
  current: Current,
  result: AsyncResult.AsyncResult<ReadonlyArray<TagSummary>, unknown>
) =>
  typeof current === "object" &&
  Option.exists(AsyncResult.value(result), (tags) =>
    tags.some((tag) => tag.name === current.tag)
  )
    ? current.tag
    : null;

// On a phone the tags run sideways in one scrolling row, and the open tag
// can start far off the edge. Scroll it into view once it's listed.
// `block: "nearest"` leaves the page where it is when the row is on screen.
const showCurrentTag = (tag: string | null) =>
  tag !== null &&
  Subscription.make("show-current-tag", tag, () =>
    Stream.make(TagNavMessage.ListedCurrentTag())
  );

const TagNavNoDeps = Html.component({
  name: "TagNav",
  props: Schema.Struct({ current: Current, page: Page }),
  model: Schema.Struct({}),
  message: TagNavMessage,
  queries: { tags: { query: ListTags, args: () => ({}) } },
}).make({
  init: () => ({}),
  update: {
    ClickedRetry: ($) => $.run(RefreshNotes.make()),
    ListedCurrentTag: ($) =>
      $.run(
        HtmlCommand.scrollIntoView(CurrentTag, () => Component.noop, {
          block: "nearest",
          inline: "center",
          behavior: "instant",
        })
      ),
  },
  subscriptions: ({ props, queries }) => [
    showCurrentTag(listedTag(props.current, queries.tags)),
  ],
  view: (h) =>
    h.nav
      .attr("aria-label", t("label"))
      .class(sx(styles.root))
      .children(
        navLink(h, {
          href: AppRoute.Index.href(),
          mark: mark(h.props.current === "allNotes", h.props.page),
          label: t("allNotes"),
        }),
        h.h2.class(sx(styles.heading)).children(t("heading")),
        tagsState(h, h.queries.tags, h.props)
      ),
});

export const TagNav = TagNavNoDeps.pipe(
  Component.provide([ListTags.layer, RefreshNotes.layer])
);

const narrow = "@media (max-width: 720px)";

const styles = stylex.create({
  root: {
    position: "relative",
    display: "flex",
    flexDirection: { default: "column", [narrow]: "row" },
    alignItems: { default: "stretch", [narrow]: "center" },
    gap: space.xxs,
    overflowX: { default: "visible", [narrow]: "auto" },
  },
  heading: {
    display: { default: "block", [narrow]: "none" },
    margin: 0,
    marginTop: space.lg,
    marginBottom: space.xs,
    paddingInline: space.sm,
    color: color.textMuted,
    fontSize: fontSize.sm,
    fontWeight: 500,
    lineHeight: lineHeight.sm,
  },
  list: {
    display: "flex",
    flexDirection: { default: "column", [narrow]: "row" },
    gap: space.xxs,
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  link: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexShrink: 0,
    gap: space.sm,
    height: 32,
    paddingInline: space.sm,
    borderRadius: radius.md,
    color: color.text,
    fontSize: fontSize.sm,
    textDecoration: "none",
    backgroundColor: "transparent",
    outline: {
      default: "none",
      ":focus-visible": `${focus.width} solid ${color.focus}`,
    },
    outlineOffset: `calc(-1 * ${focus.width})`,
  },
  current: {
    backgroundColor: color.surfaceSubtle,
    fontWeight: 600,
  },
  dot: {
    marginInlineEnd: space.sm,
  },
  dotSpace: {
    display: { default: "inline-block", [narrow]: "none" },
    width: 8,
    marginInlineEnd: space.sm,
  },
  name: {
    overflow: "hidden",
    minWidth: 0,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  label: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  count: {
    color: color.textMuted,
    fontVariantNumeric: "tabular-nums",
  },
  boneWidth: { width: { default: "60%", [narrow]: 64 } },
  note: {
    margin: 0,
    paddingInline: space.sm,
    color: color.textMuted,
    fontSize: fontSize.sm,
    lineHeight: lineHeight.sm,
  },
  retry: {
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    color: color.text,
    fontFamily: "inherit",
    fontSize: "inherit",
    textDecoration: "underline",
    textUnderlineOffset: 3,
    cursor: "pointer",
    outline: {
      default: "none",
      ":focus-visible": `${focus.width} solid ${color.focus}`,
    },
  },
});
