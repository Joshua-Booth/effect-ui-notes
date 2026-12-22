import * as stylex from "@stylexjs/stylex";
import { Option, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, Component, Head, UiSchema } from "effect/ui";
import { Html, HtmlSubscription } from "effect/ui/html";

import { TagNav } from "#widgets/tag-nav";

import { deleteNoteButton } from "#features/delete-note";
import {
  isPinPending,
  PendingPins,
  PinButton,
  shownPinned,
} from "#features/toggle-pin";

import { NotePreview } from "#entities/note";
import { type TagColors, tagColors } from "#entities/tag";

import {
  type ApiUnavailable,
  GetNote,
  ListTags,
  type Note,
  type NoteNotFound,
  type NoteSummary,
  RefreshNotes,
} from "#shared/api";
import { AppNavigation, AppRoute } from "#shared/routes";
import { color, fontSize, lineHeight, space } from "#shared/tokens.stylex";
import {
  Breadcrumbs,
  link,
  Loading,
  pendingButton,
  SidebarLayout,
  skeleton,
  Skeleton,
  sx,
  tipGroup,
  visuallyHidden,
} from "#shared/ui";

import {
  loadProblem,
  type ShownLoadProblem,
  whileOffline,
} from "../model/load-problem.ts";
import { type ShownNote, shownNote } from "../model/shown-note.ts";
import { t } from "./copy.ts";
import { NoteEditor } from "./note-editor.ts";

export const NotePageMessage = UiSchema.TaggedEnum({
  ClickedRetry: {},
  ClickedDelete: { id: Schema.String, title: Schema.String },
  ToggledPin: { pinned: Schema.Boolean },
  ChangedConnectivity: { online: Schema.Boolean },
  RequestedDeleteTip: {},
  ClosedDeleteTip: {},
});

export const NotePageEvents = UiSchema.TaggedEnum({
  RequestedDelete: { id: Schema.String, title: Schema.String },
  RequestedPin: { id: Schema.String, pinned: Schema.Boolean },
});
type H = Html.H<typeof NotePageMessage.Type>;
type NoteHead = Pick<Note, "id" | "title" | "pinned">;

const backLink = (h: H) =>
  link(h, AppRoute.Index.href()).children(t("allNotes"));

const trail = (tag: string | null) => [
  { label: t("allNotes"), href: AppRoute.Index.href() },
  ...(tag === null
    ? []
    : [{ label: tag, href: AppRoute.Index.href({ search: { tag } }) }]),
];

interface Context {
  readonly tag: string | null;
  readonly deleting: boolean;
  readonly online: boolean;
  readonly colors: TagColors;
  readonly pins: PendingPins;
  readonly deleteTip: boolean;
}

const actions = (h: H, note: NoteHead, { deleteTip, pins }: Context) =>
  h.div.class(sx(styles.actions)).children(
    PinButton(h, {
      key: "pin",
      props: {
        title: note.title,
        pinned: shownPinned(pins, note),
        pending: isPinPending(pins, note.id),
      },
      onEmit: {
        Toggled: ({ pinned }) => NotePageMessage.ToggledPin({ pinned }),
      },
    }),
    deleteNoteButton(h, {
      title: note.title,
      onClick: NotePageMessage.ClickedDelete({
        id: note.id,
        title: note.title,
      }),
      tip: {
        open: deleteTip,
        onOpen: () => NotePageMessage.RequestedDeleteTip(),
        onClose: () => NotePageMessage.ClosedDeleteTip(),
      },
    })
  );

const toolbar = (h: H, note: NoteHead, context: Context) =>
  h.div.class(sx(styles.toolbar)).children(
    Breadcrumbs(h, {
      label: t("breadcrumb"),
      trail: trail(context.tag),
      current: note.title,
    }),
    tipGroup(h, actions(h, note, context))
  );

const heading = (h: H, note: NoteHead) =>
  h.h1
    .class(sx(visuallyHidden.root))
    .children(t("heading", { title: note.title }));

const noteView = (h: H, note: Note, context: Context) => [
  toolbar(h, note, context),
  heading(h, note),
  NoteEditor(h, {
    key: note.id,
    props: { note, deleting: context.deleting, colors: context.colors },
  }),
];

const previewView = (h: H, note: NoteSummary, context: Context) => [
  toolbar(h, note, context),
  heading(h, note),
  h.div
    .key("preview")
    .attr("inert", "")
    .attr("aria-busy", "true")
    .children(
      NoteEditor(h, {
        key: `preview:${note.id}`,
        props: {
          note: { ...note, body: note.excerpt },
          deleting: false,
          colors: context.colors,
        },
      })
    ),
];

const problemCopy = (problem: ShownLoadProblem) =>
  ({
    notFound: { heading: t("notFoundHeading"), text: t("notFound") },
    offline: { heading: t("offlineHeading"), text: t("loadOffline") },
    unavailable: {
      heading: t("unavailableHeading"),
      text: t("loadUnavailable"),
    },
    failed: { heading: t("unavailableHeading"), text: t("loadFailed") },
  })[problem];

const retryButton = (h: H, waiting: boolean) =>
  pendingButton(h, "primary", { label: t("tryAgain"), pending: waiting }).on(
    "click",
    NotePageMessage.ClickedRetry()
  );

const problemOf = (
  error: Option.Option<NoteNotFound | ApiUnavailable>,
  online: boolean
) => whileOffline(loadProblem(error), online);

const retries = (problem: ShownLoadProblem) =>
  problem !== "notFound" && problem !== "offline";

const loadFailure = (h: H, problem: ShownLoadProblem, waiting: boolean) =>
  h.div
    .attr("role", "alert")
    .class(sx(styles.failure))
    .children(
      h.h1.class(sx(styles.heading)).children(problemCopy(problem).heading),
      h.p.class(sx(styles.text)).children(problemCopy(problem).text),
      retries(problem) && retryButton(h, waiting),
      backLink(h)
    );

const field = (
  h: H,
  labelWidth: stylex.StyleXStyles,
  control: stylex.StyleXStyles
) =>
  h.div
    .class(sx(styles.field))
    .children(Skeleton(h, skeleton.textSm, labelWidth), Skeleton(h, control));

const toolbarShape = (h: H) =>
  h.div
    .class(sx(styles.toolbar))
    .children(
      Skeleton(h, skeleton.textSm, styles.linkWidth),
      h.div
        .class(sx(styles.actions))
        .children(Skeleton(h, styles.pinShape), Skeleton(h, styles.pinShape))
    );

const formShape = (h: H) =>
  h.div
    .class(sx(styles.stack))
    .children(
      field(h, styles.titleLabelWidth, skeleton.control),
      field(h, styles.noteLabelWidth, styles.textareaShape),
      field(h, styles.tagLabelWidth, skeleton.control),
      h.div
        .class(sx(styles.saveBar))
        .children(Skeleton(h, skeleton.control, styles.buttonWidth))
    );

const editorSkeleton = (h: H) =>
  Loading(h, {
    label: t("loading"),
    shapes: [
      h.div.class(sx(styles.page)).children(toolbarShape(h), formShape(h)),
    ],
  });

const content = (h: H, shown: ShownNote, context: Context) => {
  switch (shown._tag) {
    case "Editor":
      return noteView(h, shown.note, context);
    case "Preview":
      return previewView(h, shown.note, context);
    case "Failed":
      return [
        loadFailure(h, problemOf(shown.error, context.online), shown.waiting),
      ];
    case "Loading":
      return [editorSkeleton(h)];
  }
};

export const NotePageNoDeps = Html.component({
  name: "NotePage",
  props: Schema.Struct({
    id: Schema.String,
    tag: Schema.NullOr(Schema.String),
    pins: PendingPins,
  }),
  model: Schema.Struct({
    deleting: Schema.Boolean,
    online: Schema.Boolean,
    deleteTip: Schema.Boolean,
  }),
  message: NotePageMessage,
  events: NotePageEvents,
  queries: {
    note: { query: GetNote, args: ({ props }) => ({ id: props.id }) },
    tags: { query: ListTags, args: () => ({}) },
  },
  reads: { preview: NotePreview },
}).make({
  init: () => ({ deleting: false, online: true, deleteTip: false }),
  update: {
    ClickedRetry: ($) =>
      AsyncResult.isWaiting($.queries.note)
        ? $.model
        : $.run(RefreshNotes.make()),
    ClickedDelete: ($, { id, title }) =>
      $.model.deleting
        ? $.model
        : $.evolve({ deleting: true })
            .emit(NotePageEvents.RequestedDelete({ id, title }))
            .run(
              AppNavigation.Index.replace({
                search: $.props.tag === null ? {} : { tag: $.props.tag },
              }).pipe(Command.asNoop)
            ),
    ToggledPin: ($, { pinned }) =>
      $.emit(NotePageEvents.RequestedPin({ id: $.props.id, pinned })),
    ChangedConnectivity: ($, { online }) => $.evolve({ online }),
    RequestedDeleteTip: ($) => $.evolve({ deleteTip: true }),
    ClosedDeleteTip: ($) => $.evolve({ deleteTip: false }),
  },
  subscriptions: () => [
    HtmlSubscription.onConnectivity((online) =>
      NotePageMessage.ChangedConnectivity({ online })
    ),
  ],
  head: ({ model, queries }) => [
    Head.title(
      Option.match(AsyncResult.value(queries.note), {
        onNone: () =>
          AsyncResult.isFailure(queries.note)
            ? problemCopy(
                problemOf(AsyncResult.error(queries.note), model.online)
              ).heading
            : t("loadingTitle"),
        onSome: (note) => note.title,
      })
    ),
  ],
  view: (h, model) =>
    SidebarLayout(h, {
      sidebar: TagNav(h, {
        key: "tags",
        props: {
          current: h.props.tag === null ? "allNotes" : { tag: h.props.tag },
          page: "note",
        },
      }),
      main: content(
        h,
        shownNote({
          result: h.queries.note,
          id: h.props.id,
          listCopy: h.reads.preview,
        }),
        {
          tag: h.props.tag,
          deleting: model.deleting,
          online: model.online,
          colors: tagColors(h.queries.tags),
          pins: h.props.pins,
          deleteTip: model.deleteTip,
        }
      ),
    }),
});

export const NotePage = NotePageNoDeps.pipe(
  Component.provide([GetNote.layer, ListTags.layer, RefreshNotes.layer])
);

const styles = stylex.create({
  linkWidth: { width: 160 },
  pinShape: { width: 32, height: 32 },
  titleLabelWidth: { width: 32 },
  noteLabelWidth: { width: 36 },
  tagLabelWidth: { width: 64 },
  textareaShape: { height: 280 },
  buttonWidth: { width: 64 },
  page: {
    display: "flex",
    flexDirection: "column",
    gap: space.xl,
  },
  stack: {
    display: "flex",
    flexDirection: "column",
    gap: space.lg,
  },
  saveBar: {
    paddingBlock: space.md,
    borderTopWidth: 1,
    borderTopStyle: "solid",
    borderTopColor: color.border,
  },
  toolbar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
    minHeight: 32,
  },
  actions: {
    display: "flex",
    alignItems: "center",
    gap: space.xs,
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: space.xs,
  },
  failure: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: space.md,
  },
  heading: {
    margin: 0,
    fontSize: fontSize.xl,
    fontWeight: 600,
    lineHeight: lineHeight.xl,
  },
  text: {
    margin: 0,
  },
});
