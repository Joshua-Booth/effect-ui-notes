import * as stylex from "@stylexjs/stylex";
import { DateTime, Option, Schema, Stream } from "effect";
import { AsyncResult } from "effect/reactivity";
import {
  Command,
  Component,
  Head,
  type Query,
  Router,
  Subscription,
  UiSchema,
} from "effect/ui";
import { Html, HtmlCommand } from "effect/ui/html";
import { VirtualList } from "effect/ui/kit";
import { Pin, PinOff, Trash2 } from "lucide";

import { TagNav } from "#widgets/tag-nav";

import { DeleteTagPrompt } from "#features/delete-tag";
import { PendingPins, withPendingPins } from "#features/toggle-pin";

import { NoteCard, NoteCardSkeleton, NotePreview } from "#entities/note";
import { colorOf, type TagColors, tagColors, TagLabel } from "#entities/tag";

import {
  ListNotes,
  ListTags,
  normalizeTag,
  notesPageSize,
  NoteSummary,
  RefreshNotes,
} from "#shared/api";
import { AppNavigation, AppRoute } from "#shared/routes";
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
  SidebarLayout,
  sx,
  TextField,
  visuallyHidden,
} from "#shared/ui";

import { Creation } from "../model/creations.ts";
import { PendingDeletes, withoutPending } from "../model/pending-deletes.ts";
import {
  type Group,
  type ListItem,
  listItems,
  placeKey,
} from "../model/sections.ts";
import { t } from "./copy.ts";
import { CreateNoteForm } from "./create-note-form.ts";
import { TagMenu, TagMenuTrigger } from "./tag-menu.ts";

export const NotesIndexMessage = UiSchema.TaggedEnum({
  SubmittedNote: { title: Schema.String },
  UpdatedSearch: { text: Schema.String },
  ClickedRetry: {},
  ClickedMore: {},
  ScrolledNotes: { rowsLeft: Schema.Number },
  Ticked: { now: Schema.DateTimeUtc },
  OpenedNote: { note: NoteSummary },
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
  RequestedTagMenu: {},
  ClosedTagMenu: {},
  PickedTagColor: { color: Schema.NullOr(Schema.String) },
  PickedDeleteTag: {},
  CancelledDeleteTag: {},
  ConfirmedDeleteTag: {},
});

export const NotesIndexEvents = UiSchema.TaggedEnum({
  RequestedCreate: { title: Schema.String },
  RequestedPin: { id: Schema.String, pinned: Schema.Boolean },
  RequestedTagColor: {
    tag: Schema.String,
    color: Schema.NullOr(Schema.String),
  },
  RequestedDelete: { id: Schema.String, title: Schema.String },
  RequestedDeleteTag: { tag: Schema.String },
});
type H = Html.H<typeof NotesIndexMessage.Type>;

interface Listing {
  readonly tag: string | null;
  readonly search: string;
  readonly colors: TagColors;
  readonly now: DateTime.Utc | null;
  readonly openMenu: string | null;
  readonly tip: string | null;
}

interface LoadedNotes {
  readonly notes: ReadonlyArray<NoteSummary>;
  readonly more: Query.More<unknown>;
}

type ListResult = AsyncResult.AsyncResult<LoadedNotes, unknown>;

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

const menuItems = (note: NoteSummary) => [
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
  note: NoteSummary,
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
) => [
  heading !== null && groupHeading(h, heading),
  h.div
    .key("card")
    .attr("data-reorders", "")
    .class(
      sx(
        styles.card,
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
    ),
];

const listLabel = ({ tag, search }: Listing) => {
  if (search !== "") return t("matchingNotes", { search });
  return tag === null ? t("allNotes") : t("headingTagged", { tag });
};

const rowHeight = 69;
const rowsLeftToLoadMore = 30;

const noteList = (h: H, listing: Listing, { notes, more }: LoadedNotes) => {
  const items = listItems(notes);
  return VirtualList(h, {
    key: "list",
    props: {
      keys: items.map(({ note }) => placeKey(note)),
      itemSize: rowHeight,
      initialCount: 30,
      overscan: 10,
      setSize: more._tag === "End" ? items.length : -1,
    },
    onEmit: {
      Scrolled: ({ last }) =>
        NotesIndexMessage.ScrolledNotes({ rowsLeft: items.length - 1 - last }),
    },
    view: (list) =>
      list
        .list(
          h.ul.attr("aria-label", listLabel(listing)).class(sx(styles.list))
        )
        .children(
          list.items.map((index) => {
            const item = items[index]!;
            const element = h.li
              .key(item.note.id)
              .class(sx(item.heading === "others" && styles.laterGroup));
            return list
              .item({ element, index })
              .children(noteItem(h, item, listing, neighbour(items, index)));
          })
        ),
  });
};

const moreNotes = (h: H, { more }: LoadedNotes) => {
  const failed = more._tag === "Failed";
  return h.div
    .key("more")
    .class(sx(styles.more))
    .children(
      failed &&
        h.p
          .attr("role", "alert")
          .class(sx(styles.failureText))
          .children(t("moreFailed")),
      pendingButton(h, "secondary", {
        label: failed ? t("tryAgain") : t("showMore"),
        pending: more._tag === "Loading",
      }).on("click", NotesIndexMessage.ClickedMore())
    );
};

const notesView = (
  h: H,
  listing: Listing,
  loaded: LoadedNotes,
  problem: false | ReturnType<typeof refreshFailure>
) =>
  h.div
    .key("notes")
    .class(sx(styles.notes))
    .children(
      problem,
      loaded.notes.length === 0
        ? emptyState(h, listing)
        : noteList(h, listing, loaded),
      loaded.more._tag !== "End" && moreNotes(h, loaded)
    );

const emptyText = ({ tag, search }: Listing) => {
  if (search !== "") return t("emptySearch", { search });
  return tag === null ? t("empty") : t("emptyTagged", { tag });
};

const emptyState = (h: H, listing: Listing) =>
  h.p
    .key("empty")
    .ref(EmptyState)
    .attr("tabindex", "-1")
    .class(sx(styles.muted, styles.emptyState))
    .children(emptyText(listing));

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

// The last search's notes stay on screen while the next search loads.
const isLastSearch = (result: ListResult) =>
  AsyncResult.isSuccess(result) &&
  result.waiting &&
  result.value.more._tag === "Loading";

const lastSearch = (h: H, listing: Listing, { notes }: LoadedNotes) =>
  notes.length === 0
    ? listSkeleton(h)
    : notesView(h, listing, { notes, more: { _tag: "End" } }, false);

const notesState = (h: H, listing: Listing, result: ListResult) =>
  AsyncResult.match(result, {
    onInitial: () => listSkeleton(h),
    onFailure: ({ previousSuccess }) =>
      Option.match(previousSuccess, {
        onNone: () => loadFailure(h, AsyncResult.isWaiting(result)),
        onSome: ({ value: loaded }) =>
          notesView(
            h,
            listing,
            loaded,
            refreshFailure(h, AsyncResult.isWaiting(result))
          ),
      }),
    onSuccess: ({ value: loaded }) =>
      isLastSearch(result)
        ? lastSearch(h, listing, loaded)
        : notesView(h, listing, loaded, false),
  });

const searchField = (h: H, search: string) =>
  TextField(h, {
    key: "search",
    type: "search",
    label: t("search"),
    labelHidden: true,
    placeholder: t("search"),
    value: search,
    error: null,
    onUpdate: (text) => NotesIndexMessage.UpdatedSearch({ text }),
  });

const foundText = ({ notes, more }: LoadedNotes) =>
  more._tag === "End"
    ? t("found", { count: notes.length })
    : t("foundMany", { count: notesPageSize });

// Tells screen readers what a search found.
const searchStatus = (h: H, search: string, result: ListResult) =>
  h.p
    .key("found")
    .attr("role", "status")
    .class(sx(visuallyHidden.root))
    .children(
      search !== "" &&
        AsyncResult.isSuccess(result) &&
        !result.waiting &&
        foundText(result.value)
    );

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

const hasMore = (
  result: AsyncResult.AsyncResult<Pick<LoadedNotes, "more">, unknown>
) =>
  Option.exists(
    AsyncResult.value(result),
    ({ more }) => more._tag === "Available"
  );

const isEmpty = (result: ListResult) =>
  !isLastSearch(result) &&
  Option.exists(AsyncResult.value(result), ({ notes }) => notes.length === 0);

const setSearch = (text: string) =>
  Router.patchSearch(AppRoute, AppRoute.Index(), {
    q: text === "" ? undefined : text,
  }).pipe(Command.asNoop);

export const NotesIndexPageNoDeps = Html.component({
  name: "NotesIndexPage",
  props: Schema.Struct({
    tag: Schema.NullOr(Schema.String),
    search: Schema.String,
    deleting: PendingDeletes,
    pins: PendingPins,
    creation: Schema.NullOr(Creation),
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
      args: ({ props }) => ({
        ...(props.tag !== null && { tag: props.tag }),
        ...(props.search.trim() !== "" && { search: props.search.trim() }),
      }),
      debounce: "200 millis",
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
    SubmittedNote: ($, { title }) =>
      $.emit(NotesIndexEvents.RequestedCreate({ title })),
    UpdatedSearch: ($, { text }) => $.run(setSearch(text)),
    ClickedRetry: ($) =>
      AsyncResult.isWaiting($.queries.notes)
        ? $.model
        : $.run(RefreshNotes.make()),
    ClickedMore: ($) => $.loadMore("notes"),
    ScrolledNotes: ($, { rowsLeft }) =>
      rowsLeft < rowsLeftToLoadMore && hasMore($.queries.notes)
        ? $.loadMore("notes")
        : $.model,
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
        .emit(NotesIndexEvents.RequestedPin({ id, pinned }))
        .viewTransition(["reorder"]),
    PickedDelete: ($, { id, title, focusAfter }) =>
      $.evolve({ openMenu: null })
        .emit(NotesIndexEvents.RequestedDelete({ id, title }))
        .run(focusAfterDelete(focusAfter)),
    RequestedTagMenu: ($) => $.evolve({ tagMenuOpen: true, tip: null }),
    ClosedTagMenu: ($) => $.evolve({ tagMenuOpen: false }),
    PickedTagColor: ($, { color }) =>
      $.props.tag === null
        ? $.model
        : $.evolve({ tagMenuOpen: false }).emit(
            NotesIndexEvents.RequestedTagColor({ tag: $.props.tag, color })
          ),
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
    const search = h.props.search.trim();
    const loaded = AsyncResult.map(h.queries.notes, ({ items, more }) => ({
      notes: withPendingPins(
        withoutPending(items, h.props.deleting),
        h.props.pins
      ),
      more,
    }));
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
          empty: search === "" && isEmpty(loaded),
          colors: tagColors(h.queries.tags),
          menuOpen: tagMenuOpen,
          deleting: deletingTag,
          tip,
        }),
        CreateNoteForm(h, {
          key: "create",
          props: { creation: h.props.creation },
          onEmit: {
            Submitted: ({ title }) =>
              NotesIndexMessage.SubmittedNote({ title }),
          },
        }),
        h.div
          .key("list")
          .class(sx(styles.notes))
          .children(
            searchField(h, h.props.search),
            searchStatus(h, search, loaded),
            notesState(
              h,
              {
                tag: h.props.tag,
                search,
                colors: tagColors(h.queries.tags),
                now,
                openMenu,
                tip,
              },
              loaded
            )
          ),
      ],
    });
  },
});

export const NotesIndexPage = NotesIndexPageNoDeps.pipe(
  Component.provide([ListNotes.layer, ListTags.layer, RefreshNotes.layer])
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
    paddingTop: space.lg,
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
  more: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: space.sm,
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
