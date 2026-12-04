import * as stylex from "@stylexjs/stylex";
import { DateTime, Option, Schema, Stream } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Command, Component, Head, Subscription, UiSchema } from "effect/ui";
import { Html, HtmlCommand } from "effect/ui/html";
import { Pin, PinOff, Trash2 } from "lucide";

import { TagNav } from "#widgets/tag-nav";

import { DeleteTagPrompt } from "#features/delete-tag";
import { pinFailedToast, SetPinned } from "#features/toggle-pin";

import { NoteCard, NoteCardSkeleton, NotePreview } from "#entities/note";
import { colorOf, type TagColors, tagColors, TagLabel } from "#entities/tag";

import {
  ListNotes,
  ListTags,
  type Note,
  normalizeTag,
  Note as NoteSchema,
  RefreshNotes,
} from "#shared/api";
import { AppNavigation } from "#shared/routes";
import {
  color,
  control,
  fontSize,
  lineHeight,
  radius,
  space,
} from "#shared/tokens.stylex";
import {
  ActionMenu,
  Loading,
  pendingButton,
  ShowToast,
  SidebarLayout,
  sx,
  visuallyHidden,
} from "#shared/ui";

import { SetTagColor } from "../api/set-tag-color.ts";
import { PendingDeletes, withoutPending } from "../model/pending-deletes.ts";
import { type Group, type ListItem, listItems } from "../model/sections.ts";
import { t } from "./copy.ts";
import { CreateNoteForm } from "./create-note-form.ts";
import { TagMenu, TagMenuTrigger } from "./tag-menu.ts";

export const NotesIndexMessage = UiSchema.TaggedEnum({
  CreatedNote: { id: Schema.String },
  ClickedRetry: {},
  Ticked: { now: Schema.DateTimeUtc },
  OpenedNote: { note: NoteSchema },
  RequestedMenu: { id: Schema.String },
  ClosedMenu: { id: Schema.String },
  RequestedTip: { key: Schema.String },
  ClosedTip: { key: Schema.String },
  PickedPin: { id: Schema.String, pinned: Schema.Boolean },
  PickedDelete: {
    id: Schema.String,
    title: Schema.String,
    focusAfter: Schema.NullOr(Schema.String),
  },
  SetPinnedResult: { id: Schema.String, failed: Schema.Boolean },
  RequestedTagMenu: {},
  ClosedTagMenu: {},
  PickedTagColor: { color: Schema.NullOr(Schema.String) },
  TagColorResult: { failed: Schema.Boolean },
  PickedDeleteTag: {},
  CancelledDeleteTag: {},
  ConfirmedDeleteTag: {},
});

export const NotesIndexEvents = UiSchema.TaggedEnum({
  RequestedDelete: { id: Schema.String, title: Schema.String },
  RequestedDeleteTag: { tag: Schema.String },
});
type H = Html.H<typeof NotesIndexMessage.Type>;

interface Listing {
  readonly tag: string | null;
  readonly colors: TagColors;
  readonly now: DateTime.Utc | null;
  readonly openMenu: string | null;
  readonly tip: string | null;
}

const tipFor = (key: string, text: string, shown: string | null) => ({
  text,
  open: shown === key,
  onOpen: () => NotesIndexMessage.RequestedTip({ key }),
  onClose: () => NotesIndexMessage.ClosedTip({ key }),
});

const tagOptionsTip = "tag-options";

const RowLink = Html.ref("NotesIndexPage.rowLink", "a");
const EmptyState = Html.ref("NotesIndexPage.empty", "p");

const moreTags = (h: H, count: number, style: stylex.StyleXStyles) =>
  count > 0 &&
  h.span.class(sx(styles.moreTags, style)).children(t("moreTags", { count }));

const tagChips = (h: H, tags: ReadonlyArray<string>, colors: TagColors) => [
  ...tags
    .slice(0, 2)
    .map((name, index) =>
      h.span
        .class(sx(styles.chipSlot, index > 0 && styles.secondChip))
        .children(TagLabel(h, name, colorOf(colors, name)))
    ),
  moreTags(h, tags.length - 1, styles.moreNarrow),
  moreTags(h, tags.length - 2, styles.moreWide),
];

const clock = Subscription.make(
  "clock",
  Stream.tick("1 minute").pipe(
    Stream.mapEffect(() => DateTime.now),
    Stream.map((now) => NotesIndexMessage.Ticked({ now }))
  )
);

const groupHeading = (h: H, group: Group) =>
  h.h2
    .key("heading")
    .class(
      group === "pinned" ? sx(styles.groupHeading) : sx(visuallyHidden.root)
    )
    .children(group === "pinned" ? t("pinned") : t("others"));

const menuItems = (note: Note) => [
  note.pinned
    ? { value: "pin", label: t("unpin"), icon: PinOff }
    : { value: "pin", label: t("pin"), icon: Pin },
  {
    value: "delete",
    label: t("delete"),
    icon: Trash2,
    tone: "danger" as const,
  },
];

const noteMenu = (
  h: H,
  note: Note,
  { openMenu, tip }: Listing,
  focusAfter: string | null
) =>
  ActionMenu(h, {
    key: `menu-${note.id}`,
    label: t("actions", { title: note.title }),
    open: openMenu === note.id,
    items: menuItems(note),
    tip: tipFor(`row-${note.id}`, t("actionsTip"), tip),
    onOpen: () => NotesIndexMessage.RequestedMenu({ id: note.id }),
    onClose: () => NotesIndexMessage.ClosedMenu({ id: note.id }),
    onPick: (value) =>
      value === "delete"
        ? NotesIndexMessage.PickedDelete({
            id: note.id,
            title: note.title,
            focusAfter,
          })
        : NotesIndexMessage.PickedPin({ id: note.id, pinned: !note.pinned }),
  });

const focusAfterDelete = (focusAfter: string | null) =>
  HtmlCommand.Focus.make({
    ref: focusAfter === null ? EmptyState : RowLink.at(focusAfter),
  }).pipe(Command.asNoop);

const neighbour = (items: ReadonlyArray<ListItem>, index: number) =>
  (items[index + 1] ?? items[index - 1])?.note.id ?? null;

const noteItem = (
  h: H,
  { note, heading, groupStart, groupEnd }: ListItem,
  listing: Listing,
  focusAfter: string | null
) =>
  h.li.key(note.id).children(
    heading !== null && groupHeading(h, heading),
    h.div
      .key("card")
      .attr("data-reorders", "")
      .class(
        sx(
          styles.card,
          heading === "others" && styles.laterGroup,
          groupStart && styles.groupStart,
          groupEnd && styles.groupEnd
        )
      )
      .children(
        NoteCard(h, note, {
          listTag: listing.tag,
          now: listing.now,
          tags: tagChips(h, note.tags, listing.colors),
          linkRef: RowLink.at(note.id),
          onOpen: NotesIndexMessage.OpenedNote({ note }),
          highlighted: listing.openMenu === note.id,
          action: noteMenu(h, note, listing, focusAfter),
        })
      )
  );

const listLabel = (tag: string | null) =>
  tag === null ? t("allNotes") : t("headingTagged", { tag });

const noteList = (h: H, listing: Listing, notes: ReadonlyArray<Note>) =>
  notes.length === 0
    ? emptyState(h, listing.tag)
    : h.ul
        .key("list")
        .attr("aria-label", listLabel(listing.tag))
        .class(sx(styles.list))
        .children(
          listItems(notes).map((item, index, items) =>
            noteItem(h, item, listing, neighbour(items, index))
          )
        );

const notesView = (
  h: H,
  listing: Listing,
  notes: ReadonlyArray<Note>,
  problem: false | ReturnType<typeof refreshFailure>
) =>
  h.div
    .key("notes")
    .class(sx(styles.notes))
    .children(problem, noteList(h, listing, notes));

const emptyState = (h: H, tag: string | null) =>
  h.p
    .key("empty")
    .ref(EmptyState)
    .attr("tabindex", "-1")
    .class(sx(styles.muted, styles.emptyState))
    .children(tag === null ? t("empty") : t("emptyTagged", { tag }));

const listSkeleton = (h: H) =>
  Loading(h, {
    label: t("loading"),
    shapes: [
      h.div.class(sx(styles.list)).children(
        [0, 1, 2].map((i) =>
          h.div
            .key(String(i))
            .class(
              sx(
                styles.card,
                i === 0 && styles.groupStart,
                i === 2 && styles.groupEnd
              )
            )
            .children(NoteCardSkeleton(h))
        )
      ),
    ],
  });

const retryButton = (
  h: H,
  variant: "primary" | "secondary",
  waiting: boolean
) =>
  pendingButton(h, variant, { label: t("tryAgain"), pending: waiting }).on(
    "click",
    NotesIndexMessage.ClickedRetry()
  );

const refreshFailure = (h: H, waiting: boolean) =>
  h.div
    .key("problem")
    .attr("role", "alert")
    .class(sx(styles.refreshFailure))
    .children(
      h.p.class(sx(styles.failureText)).children(t("refreshFailed")),
      retryButton(h, "secondary", waiting)
    );

const loadFailure = (h: H, waiting: boolean) =>
  h.div
    .attr("role", "alert")
    .class(sx(styles.failure))
    .children(
      h.p.class(sx(styles.failureText)).children(t("failed")),
      retryButton(h, "primary", waiting)
    );

const notesState = (
  h: H,
  listing: Listing,
  result: AsyncResult.AsyncResult<ReadonlyArray<Note>, unknown>
) =>
  AsyncResult.match(result, {
    onInitial: () => listSkeleton(h),
    onFailure: ({ previousSuccess }) =>
      Option.match(previousSuccess, {
        onNone: () => loadFailure(h, AsyncResult.isWaiting(result)),
        onSome: ({ value: notes }) =>
          notesView(
            h,
            listing,
            notes,
            refreshFailure(h, AsyncResult.isWaiting(result))
          ),
      }),
    onSuccess: ({ value: notes }) => notesView(h, listing, notes, false),
  });

interface HeaderState {
  readonly tag: string | null;
  readonly empty: boolean;
  readonly colors: TagColors;
  readonly menuOpen: boolean;
  readonly deleting: boolean;
  readonly tip: string | null;
}

const tagMenu = (h: H, tag: string, state: HeaderState) =>
  TagMenu(h, {
    current: colorOf(state.colors, normalizeTag(tag)),
    open: state.menuOpen,
    deleting: state.deleting,
    tip: tipFor(tagOptionsTip, t("tagOptions"), state.tip),
    onOpen: () => NotesIndexMessage.RequestedTagMenu(),
    onClose: () => NotesIndexMessage.ClosedTagMenu(),
    onPickColor: (color) => NotesIndexMessage.PickedTagColor({ color }),
    onPickDelete: () => NotesIndexMessage.PickedDeleteTag(),
  });

const deletePrompt = (h: H, tag: string) =>
  DeleteTagPrompt(h, {
    key: "delete-tag",
    props: { tag },
    onEmit: {
      Cancelled: () => NotesIndexMessage.CancelledDeleteTag(),
      Confirmed: () => NotesIndexMessage.ConfirmedDeleteTag(),
    },
  });

const pageHeader = (h: H, state: HeaderState) => {
  const { tag } = state;
  const managed = tag !== null && !state.empty;
  return h.div
    .class(sx(styles.headerStack))
    .children(
      h.div
        .class(sx(styles.header))
        .children(
          h.h1
            .class(sx(styles.heading))
            .children(
              tag === null ? t("heading") : t("headingTagged", { tag })
            ),
          managed && tagMenu(h, tag, state)
        ),
      managed && state.deleting && deletePrompt(h, tag)
    );
};

const tagColorFailedToast = (tag: string) =>
  ShowToast.make({
    toast: {
      id: `tag-color-failed:${normalizeTag(tag)}`,
      title: t("tagColorFailed"),
      type: "error",
    },
  });

const isEmpty = (
  result: AsyncResult.AsyncResult<ReadonlyArray<unknown>, unknown>
) => Option.exists(AsyncResult.value(result), (notes) => notes.length === 0);

export const NotesIndexPageNoDeps = Html.component({
  name: "NotesIndexPage",
  props: Schema.Struct({
    tag: Schema.NullOr(Schema.String),
    deleting: PendingDeletes,
  }),
  model: Schema.Struct({
    now: Schema.NullOr(Schema.DateTimeUtc),
    openMenu: Schema.NullOr(Schema.String),
    tagMenuOpen: Schema.Boolean,
    deletingTag: Schema.Boolean,
    tip: Schema.NullOr(Schema.String),
  }),
  message: NotesIndexMessage,
  events: NotesIndexEvents,
  queries: {
    notes: {
      query: ListNotes,
      args: ({ props }) => (props.tag === null ? {} : { tag: props.tag }),
    },
    tags: { query: ListTags, args: () => ({}) },
  },
}).make({
  init: () => ({
    now: null,
    openMenu: null,
    tagMenuOpen: false,
    deletingTag: false,
    tip: null,
  }),
  update: {
    CreatedNote: ($, { id }) =>
      $.run(
        AppNavigation.Note.push({
          params: { id },
          search: $.props.tag === null ? {} : { tag: $.props.tag },
        }).pipe(Command.asNoop)
      ),
    ClickedRetry: ($) =>
      AsyncResult.isWaiting($.queries.notes)
        ? $.model
        : $.run(RefreshNotes.make()),
    Ticked: ($, { now }) => $.evolve({ now }),
    OpenedNote: ($, { note }) => $.run(NotePreview.set(Option.some(note))),
    RequestedMenu: ($, { id }) => $.evolve({ openMenu: id, tip: null }),
    ClosedMenu: ($, { id }) =>
      $.model.openMenu === id ? $.evolve({ openMenu: null }) : $.model,
    // A menu opened from the keyboard doesn't close its button's tooltip, and
    // a tooltip mustn't cover an open menu.
    RequestedTip: ($, { key }) =>
      $.model.openMenu !== null || $.model.tagMenuOpen
        ? $.model
        : $.evolve({ tip: key }),
    ClosedTip: ($, { key }) =>
      $.model.tip === key ? $.evolve({ tip: null }) : $.model,
    PickedPin: ($, { id, pinned }) =>
      $.evolve({ openMenu: null })
        .run(
          SetPinned.make({ id, pinned }).pipe(
            Command.map((result) =>
              NotesIndexMessage.SetPinnedResult({
                id,
                failed: result._tag === "FailedSetPinned",
              })
            )
          )
        )
        .viewTransition(["reorder"]),
    SetPinnedResult: ($, { id, failed }) =>
      failed ? $.run(pinFailedToast(id).pipe(Command.asNoop)) : $.model,
    PickedDelete: ($, { id, title, focusAfter }) =>
      $.evolve({ openMenu: null })
        .emit(NotesIndexEvents.RequestedDelete({ id, title }))
        .run(focusAfterDelete(focusAfter)),
    RequestedTagMenu: ($) => $.evolve({ tagMenuOpen: true, tip: null }),
    ClosedTagMenu: ($) => $.evolve({ tagMenuOpen: false }),
    PickedTagColor: ($, { color }) =>
      $.props.tag === null
        ? $.model
        : $.evolve({ tagMenuOpen: false }).run(
            SetTagColor.make({ tag: $.props.tag, color }).pipe(
              Command.map((result) =>
                NotesIndexMessage.TagColorResult({
                  failed: result._tag === "FailedSetTagColor",
                })
              )
            )
          ),
    TagColorResult: ($, { failed }) =>
      failed && $.props.tag !== null
        ? $.run(tagColorFailedToast($.props.tag).pipe(Command.asNoop))
        : $.model,
    PickedDeleteTag: ($) => $.evolve({ tagMenuOpen: false, deletingTag: true }),
    CancelledDeleteTag: ($) =>
      $.evolve({ deletingTag: false }).run(
        HtmlCommand.focus(TagMenuTrigger, () => Component.noop)
      ),
    ConfirmedDeleteTag: ($) =>
      $.model.deletingTag && $.props.tag !== null
        ? $.evolve({ deletingTag: false })
            .emit(NotesIndexEvents.RequestedDeleteTag({ tag: $.props.tag }))
            .run(
              AppNavigation.Index.replace({ search: {} }).pipe(Command.asNoop)
            )
        : $.model,
  },
  subscriptions: () => [clock],
  head: ({ props }) => [
    Head.title(
      props.tag === null
        ? t("documentTitle")
        : t("documentTitleTagged", { tag: props.tag })
    ),
  ],
  view: (h, { now, openMenu, tagMenuOpen, deletingTag, tip }) => {
    const notes = AsyncResult.map(h.queries.notes, (loaded) =>
      withoutPending(loaded, h.props.deleting)
    );
    return SidebarLayout(h, {
      sidebar: TagNav(h, {
        key: "tags",
        props: {
          current: h.props.tag === null ? "allNotes" : { tag: h.props.tag },
          page: "list",
        },
      }),
      main: [
        pageHeader(h, {
          tag: h.props.tag,
          empty: isEmpty(notes),
          colors: tagColors(h.queries.tags),
          menuOpen: tagMenuOpen,
          deleting: deletingTag,
          tip,
        }),
        CreateNoteForm(h, {
          key: "create",
          props: { tag: h.props.tag },
          onEmit: {
            Created: ({ note }) =>
              NotesIndexMessage.CreatedNote({ id: note.id }),
          },
        }),
        notesState(
          h,
          {
            tag: h.props.tag,
            colors: tagColors(h.queries.tags),
            now,
            openMenu,
            tip,
          },
          notes
        ),
      ],
    });
  },
});

export const NotesIndexPage = NotesIndexPageNoDeps.pipe(
  Component.provide([
    ListNotes.layer,
    ListTags.layer,
    RefreshNotes.layer,
    SetPinned.layer,
    SetTagColor.layer,
    ShowToast.layer,
  ])
);

const narrowRow = "@container notes (max-width: 520px)";

const styles = stylex.create({
  moreTags: {
    flexShrink: 0,
    color: color.textMuted,
    fontSize: fontSize.sm,
  },
  secondChip: {
    display: { default: "inline-grid", [narrowRow]: "none" },
  },
  moreWide: {
    display: { default: "inline", [narrowRow]: "none" },
  },
  moreNarrow: {
    display: { default: "none", [narrowRow]: "inline" },
  },
  chipSlot: {
    display: "inline-grid",
    gridTemplateColumns: "minmax(0, auto)",
    minWidth: 0,
    maxWidth: "8rem",
  },
  headerStack: {
    display: "flex",
    flexDirection: "column",
    gap: space.md,
  },
  header: {
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: space.sm,
    minHeight: control.height,
  },
  heading: {
    minWidth: 0,
    margin: 0,
    overflowWrap: "anywhere",
    fontSize: fontSize.xl,
    fontWeight: 600,
    lineHeight: lineHeight.xl,
    letterSpacing: "-0.01em",
  },
  notes: {
    display: "flex",
    flexDirection: "column",
    gap: space.md,
  },
  groupHeading: {
    margin: 0,
    marginBottom: space.sm,
    color: color.textMuted,
    fontSize: fontSize.sm,
    fontWeight: 500,
    lineHeight: lineHeight.sm,
  },
  laterGroup: {
    marginTop: space.lg,
  },
  list: {
    containerName: "notes",
    containerType: "inline-size",
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  card: {
    overflow: "hidden",
    borderStyle: "solid",
    borderColor: color.border,
    borderTopWidth: 1,
    borderInlineStartWidth: 1,
    borderInlineEndWidth: 1,
    borderBottomWidth: 0,
  },
  groupStart: {
    borderStartStartRadius: radius.md,
    borderStartEndRadius: radius.md,
  },
  groupEnd: {
    borderBottomWidth: 1,
    borderEndStartRadius: radius.md,
    borderEndEndRadius: radius.md,
  },
  refreshFailure: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
    padding: space.sm,
    paddingInlineStart: space.md,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.borderDanger,
    borderRadius: radius.md,
  },
  muted: {
    margin: 0,
    color: color.textMuted,
  },
  emptyState: {
    outline: "none",
  },
  failure: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: space.md,
  },
  failureText: {
    margin: 0,
  },
});
