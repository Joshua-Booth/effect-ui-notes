import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { Command, Component, Head, Router, UiSchema } from "effect/ui";
import { Html, HtmlCommand, HtmlHead, HtmlSubscription } from "effect/ui/html";
import { Toaster } from "effect/ui/kit";
import { PanelLeft } from "lucide";

import { NotFoundPage } from "#pages/not-found";
import { NotePage } from "#pages/note";
import {
  changeList,
  closeCreateFailedToast,
  ConfirmNote,
  createFailedToast,
  CreateNote,
  CreateNoteResult,
  creationIn,
  Creations,
  forgetCreation,
  isBusy,
  NotesIndexPage,
  type PendingDeletes,
  SetTagColor,
  SetTagColorResult,
  setCreation,
  tagColorFailedToast,
} from "#pages/notes-index";

import {
  deleteNote,
  deletingNoteToast,
  restoreNote,
  SetDeleted,
  SetDeletedOutcome,
} from "#features/delete-note";
import {
  DeleteTag,
  deleteTag,
  DeleteTagResult,
  RestoreTag,
  restoreTag,
} from "#features/delete-tag";
import {
  closePinFailedToast,
  PendingPins,
  pinFailedToast,
  PinOutcome,
  type PinStep,
  requestPin,
  SetPinned,
  setPinned,
  settlePin,
} from "#features/toggle-pin";

import { normalizeTag } from "#shared/api";
import { currentDirection, currentLocale } from "#shared/i18n";
import { AppNavigation, AppRoute } from "#shared/routes";
import { color, focus, fontSize, radius, space } from "#shared/tokens.stylex";
import {
  CloseToast,
  icon,
  iconButton,
  page,
  press,
  ShowToast,
  sidebarId,
  sidebarShell,
  states,
  sx,
  UpdateToast,
  withTip,
} from "#shared/ui";

import { ConnectionStatus } from "./connection-status.ts";
import { t } from "./copy.ts";
import { deletionToast } from "./deletion-toasts.ts";
import {
  DeletedItem,
  deletionOf,
  Deletions,
  type DeletionStep,
  dismissDeletion,
  isDeleting,
  noDeletions,
  offeredUndos,
  pendingDeletes,
  settleDelete,
  settleTagDelete,
  settleUndo,
  startDelete,
  startUndo,
} from "./deletions.ts";
import {
  appleKeyboard,
  FocusOutOfSidebar,
  loadSidebarOpen,
  SaveSidebar,
} from "./sidebar.ts";
import { ToastHost } from "./toast-host.ts";

const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  RequestedCreate: {
    tag: Schema.NullOr(Schema.String),
    title: Schema.String,
  },
  FinishedCreate: {
    tag: Schema.NullOr(Schema.String),
    title: Schema.String,
    result: CreateNoteResult,
  },
  RequestedDelete: { id: Schema.String, title: Schema.String },
  FinishedDelete: { toastId: Schema.String, outcome: SetDeletedOutcome },
  RequestedDeleteTag: { tag: Schema.String },
  FinishedDeleteTag: {
    tag: Schema.String,
    toastId: Schema.String,
    result: DeleteTagResult,
  },
  RequestedUndo: { toastId: Schema.String },
  FinishedUndo: { toastId: Schema.String, outcome: SetDeletedOutcome },
  DismissedToast: { toastId: Schema.String },
  RequestedPin: { id: Schema.String, pinned: Schema.Boolean },
  FinishedPin: { id: Schema.String, outcome: PinOutcome },
  RequestedTagColor: {
    tag: Schema.String,
    color: Schema.NullOr(Schema.String),
  },
  FinishedTagColor: { tag: Schema.String, result: SetTagColorResult },
  ToggledSidebar: {},
  RequestedSidebarTip: {},
  ClosedSidebarTip: {},
});

const requestedDelete = ({ id, title }: { id: string; title: string }) =>
  AppMessage.RequestedDelete({ id, title });

const requestedPin = ({ id, pinned }: { id: string; pinned: boolean }) =>
  AppMessage.RequestedPin({ id, pinned });

const pinCommands = (id: string, { send, failed }: PinStep) => [
  ...(send === null
    ? []
    : [
        setPinned(id, send).pipe(
          Command.map((outcome) => AppMessage.FinishedPin({ id, outcome }))
        ),
      ]),
  ...(failed ? [pinFailedToast(id).pipe(Command.asNoop)] : []),
];

const undoDelete = (toastId: string, item: DeletedItem) => {
  const finished = (outcome: SetDeletedOutcome) =>
    AppMessage.FinishedUndo({ toastId, outcome });
  return DeletedItem.match(item, {
    Note: ({ id }) => restoreNote(id).pipe(Command.map(finished)),
    Tag: ({ tag, ids }) => restoreTag(tag, ids).pipe(Command.map(finished)),
  });
};

type H = Html.H<typeof AppMessage.Type>;

const MainRef = Html.ref("App.main", "main");

type Sidebar = {
  readonly open: boolean;
  readonly tip: boolean;
  readonly appleKeys: boolean;
};

const toggleSidebarShortcut = HtmlSubscription.shortcuts([
  {
    key: "\\",
    mod: true,
    whileTyping: true,
    message: AppMessage.ToggledSidebar(),
  },
]);

const sidebarToggle = (h: H, sidebar: Sidebar) => {
  const tip = {
    text: t("sidebar"),
    shortcut: sidebar.appleKeys
      ? t("sidebarShortcutApple")
      : t("sidebarShortcut"),
    open: sidebar.tip,
    onOpen: () => AppMessage.RequestedSidebarTip(),
    onClose: () => AppMessage.ClosedSidebarTip(),
  };
  return h.span.class(sx(styles.sidebarToggle)).children(
    withTip(h, "sidebar-tip", tip, (trigger) =>
      trigger(h.button)
        .attr("type", "button")
        .attr("aria-label", t("sidebar"))
        .attr("aria-expanded", sidebar.open ? "true" : "false")
        .attr("aria-controls", sidebarId)
        .attr("aria-keyshortcuts", sidebar.appleKeys ? "Meta+\\" : "Control+\\")
        .class(sx(iconButton.root, states.layer, states.iconText, press.root))
        .on("click", AppMessage.ToggledSidebar())
        .children(icon(h, PanelLeft, iconButton.icon))
    )
  );
};

const appHeader = (h: H, sidebar: Sidebar | null) =>
  h.header
    .class(sx(styles.header))
    .children(
      h.div
        .class(sx(styles.headerInner))
        .children(
          sidebar !== null && sidebarToggle(h, sidebar),
          h.a
            .attr("href", AppRoute.Index.href())
            .class(sx(styles.brand))
            .children(t("brand")),
          ConnectionStatus(h, { key: "connection" })
        )
    );

const tagFilter = (tag: string | undefined) => {
  const normalized = normalizeTag(tag ?? "");
  return normalized === "" ? null : normalized;
};

const listTag = (route: AppRoute) =>
  route._tag === "Index" ? tagFilter(route.search.tag) : undefined;

// Typing in the search box changes the route, but the list stays open.
const staysOnList = (from: AppRoute, to: AppRoute) =>
  to._tag === "Index" && listTag(from) === listTag(to);

// Once a note is open, the user knows it was made.
const confirmOpened = (route: AppRoute) =>
  route._tag === "Note"
    ? [ConfirmNote.make({ id: route.params.id }).pipe(Command.asNoop)]
    : [];

const openNote = (id: string, tag: string | null) =>
  AppNavigation.Note.push({
    params: { id },
    search: tag === null ? {} : { tag },
  }).pipe(Command.asNoop);

interface Pending {
  readonly creations: Creations;
  readonly deleting: PendingDeletes;
  readonly pins: PendingPins;
}

const routeView = (
  h: H,
  route: AppRoute,
  { creations, deleting, pins }: Pending
) =>
  AppRoute.match(route, {
    Index: (index) => {
      const tag = tagFilter(index.search.tag);
      return NotesIndexPage(h, {
        key: tag === null ? "index" : `index:${tag}`,
        props: {
          tag,
          search: index.search.q ?? "",
          deleting,
          pins,
          creation: creationIn(creations, tag),
        },
        onEmit: {
          RequestedCreate: ({ title }) =>
            AppMessage.RequestedCreate({ tag, title }),
          RequestedPin: requestedPin,
          RequestedDelete: requestedDelete,
          RequestedTagColor: ({ tag, color }) =>
            AppMessage.RequestedTagColor({ tag, color }),
          RequestedDeleteTag: ({ tag }) =>
            AppMessage.RequestedDeleteTag({ tag }),
        },
      });
    },
    Note: (note) =>
      NotePage(h, {
        key: AppRoute.printPath(note),
        props: { id: note.params.id, tag: tagFilter(note.search.tag), pins },
        onEmit: {
          RequestedDelete: requestedDelete,
          RequestedPin: requestedPin,
        },
      }),
    NotFound: () => NotFoundPage(h, { key: "not-found" }),
  });

const AppDef = Html.component({
  name: "App",
  props: Schema.Struct({
    route: AppRoute,
    sidebarOpen: Schema.Boolean,
    appleKeys: Schema.Boolean,
  }),
  model: Schema.Struct({
    route: AppRoute,
    creations: Creations,
    deletions: Deletions,
    pins: PendingPins,
    sidebarOpen: Schema.Boolean,
    sidebarTip: Schema.Boolean,
    appleKeys: Schema.Boolean,
  }),
  message: AppMessage,
});

const moveOn = (
  toastId: string,
  step: (deletions: Deletions) => DeletionStep
) =>
  AppDef.update(($) => {
    const deletion = deletionOf($.model.deletions, toastId);
    const { deletions, notice } = step($.model.deletions);
    return deletion === undefined || notice === null
      ? $.evolve({ deletions })
      : $.evolve({ deletions }).run(
          deletionToast(toastId, deletion.item, notice).pipe(Command.asNoop)
        );
  });

export const App = AppDef.make({
  init: ($) =>
    $.set({
      route: $.props.route,
      creations: [],
      deletions: noDeletions,
      pins: [],
      sidebarOpen: $.props.sidebarOpen,
      sidebarTip: false,
      appleKeys: $.props.appleKeys,
    }).run(...confirmOpened($.props.route)),
  update: {
    ChangedRoute: ($, { route }) =>
      staysOnList($.model.route, route)
        ? $.evolve({ route })
        : $.evolve({
            route,
            creations: changeList(
              $.model.creations,
              listTag($.model.route),
              listTag(route)
            ),
          })
            .run(
              HtmlCommand.focus(MainRef, () => Component.noop, {
                preventScroll: true,
              }),
              ...confirmOpened(route)
            )
            .viewTransition(["navigate"]),
    // The layout runs creates, pins, tag colours and deletes, not the page that
    // asked, so one keeps going and still shows its toast after the page is left.
    RequestedCreate: ($, { tag, title }) => {
      const { creations } = $.model;
      if (isBusy(creationIn(creations, tag))) return $.model;
      return $.evolve({
        creations: setCreation(creations, { tag, title, stage: "creating" }),
      }).run(
        closeCreateFailedToast(tag).pipe(Command.asNoop),
        CreateNote.make({ tag, title }).pipe(
          Command.map((result) =>
            AppMessage.FinishedCreate({ tag, title, result })
          )
        )
      );
    },
    FinishedCreate: ($, { tag, title, result }) => {
      const { creations, route } = $.model;
      const onList = listTag(route) === tag;
      return CreateNoteResult.match(result, {
        SucceededCreateNote: ({ note }) =>
          onList
            ? $.evolve({
                creations: setCreation(creations, {
                  tag,
                  title,
                  stage: "opening",
                }),
              }).run(openNote(note.id, tag))
            : $.evolve({ creations: forgetCreation(creations, tag) }),
        FailedCreateNote: () => {
          const failed = $.evolve({
            creations: setCreation(creations, { tag, title, stage: "failed" }),
          });
          return onList
            ? failed
            : failed.run(createFailedToast(tag, title).pipe(Command.asNoop));
        },
      });
    },
    RequestedPin: ($, { id, pinned }) => {
      const step = requestPin($.model.pins, id, pinned);
      return $.evolve({ pins: step.pins }).run(
        closePinFailedToast(id).pipe(Command.asNoop),
        ...pinCommands(id, step)
      );
    },
    FinishedPin: ($, { id, outcome }) => {
      const step = settlePin($.model.pins, id, outcome);
      return $.evolve({ pins: step.pins }).run(...pinCommands(id, step));
    },
    RequestedTagColor: ($, { tag, color }) =>
      $.run(
        SetTagColor.make({ tag, color }).pipe(
          Command.map((result) => AppMessage.FinishedTagColor({ tag, result }))
        )
      ),
    FinishedTagColor: ($, { tag, result }) =>
      result._tag === "FailedSetTagColor"
        ? $.run(tagColorFailedToast(tag).pipe(Command.asNoop))
        : $.model,
    RequestedDelete: ($, { id, title }) => {
      const item = DeletedItem.Note({ id, title });
      if (isDeleting($.model.deletions, item)) return $.model;
      const { deletions, toastId } = startDelete($.model.deletions, item);
      return $.evolve({ deletions }).run(
        deletingNoteToast(toastId, title).pipe(Command.asNoop),
        deleteNote(id).pipe(
          Command.map((outcome) =>
            AppMessage.FinishedDelete({ toastId, outcome })
          )
        )
      );
    },
    FinishedDelete: ($, { toastId, outcome }) =>
      $.combine(
        moveOn(toastId, (deletions) =>
          settleDelete(deletions, toastId, outcome !== "failed")
        )
      ),
    RequestedDeleteTag: ($, { tag }) => {
      const item = DeletedItem.Tag({ tag, ids: [] });
      if (isDeleting($.model.deletions, item)) return $.model;
      const { deletions, toastId } = startDelete($.model.deletions, item);
      return $.evolve({ deletions }).run(
        deleteTag(tag).pipe(
          Command.map((result) =>
            AppMessage.FinishedDeleteTag({ tag, toastId, result })
          )
        )
      );
    },
    FinishedDeleteTag: ($, { tag, toastId, result }) =>
      $.combine(
        moveOn(toastId, (deletions) =>
          DeleteTagResult.match(result, {
            SucceededDeleteTag: ({ ids }) =>
              settleTagDelete(deletions, toastId, { tag, ids }),
            FailedDeleteTag: () => settleDelete(deletions, toastId, false),
          })
        )
      ),
    RequestedUndo: ($, { toastId }) => {
      const deletion = deletionOf($.model.deletions, toastId);
      const step = startUndo($.model.deletions, toastId);
      return deletion === undefined || step.notice === null
        ? $.model
        : $.combine(
            moveOn(toastId, () => step),
            ($) => $.run(undoDelete(toastId, deletion.item))
          );
    },
    FinishedUndo: ($, { toastId, outcome }) =>
      $.combine(
        moveOn(toastId, (deletions) => settleUndo(deletions, toastId, outcome))
      ),
    DismissedToast: ($, { toastId }) =>
      $.evolve({ deletions: dismissDeletion($.model.deletions, toastId) }),
    ToggledSidebar: ($) => {
      const open = !$.model.sidebarOpen;
      const save = SaveSidebar.make({ open }).pipe(Command.asNoop);
      const leave = FocusOutOfSidebar.make({}).pipe(Command.asNoop);
      return $.evolve({ sidebarOpen: open }).run(
        ...(open ? [save] : [save, leave])
      );
    },
    RequestedSidebarTip: ($) => $.evolve({ sidebarTip: true }),
    ClosedSidebarTip: ($) => $.evolve({ sidebarTip: false }),
  },
  subscriptions: ({ model }) => [
    Router.subscription(AppRoute, model.route, (route) =>
      AppMessage.ChangedRoute({ route })
    ),
    ...(model.route._tag === "NotFound" ? [] : [toggleSidebarShortcut]),
  ],
  head: () => [
    Head.titleTemplate((title) => t("titleTemplate", { title })),
    HtmlHead.lang(currentLocale()),
    HtmlHead.dir(currentDirection()),
    HtmlHead.bodyClass(sx(page.frame) ?? []),
  ],
  view: (
    h,
    { route, creations, deletions, pins, sidebarOpen, sidebarTip, appleKeys }
  ) =>
    h.div.class(sx(styles.shell)).children(
      h.a
        .attr("href", "#main")
        .class(sx(styles.skipLink))
        .children(t("skipToContent")),
      appHeader(
        h,
        route._tag === "NotFound"
          ? null
          : { open: sidebarOpen, tip: sidebarTip, appleKeys }
      ),
      h.main
        .ref(MainRef)
        .attr("id", "main")
        .attr("tabindex", "-1")
        .attr("data-sidebar", sidebarOpen ? undefined : "closed")
        .class(sx(styles.main, sidebarShell))
        .children(
          routeView(h, route, {
            creations,
            deleting: pendingDeletes(deletions),
            pins,
          })
        ),
      ToastHost(h, {
        key: "toasts",
        props: { undos: offeredUndos(deletions) },
        onEmit: {
          RequestedUndo: ({ toastId }) => AppMessage.RequestedUndo({ toastId }),
          Dismissed: ({ toastId }) => AppMessage.DismissedToast({ toastId }),
        },
      })
    ),
}).pipe(
  Component.provide([
    Toaster.layer,
    CreateNote.layer,
    ConfirmNote.layer,
    SetDeleted.layer,
    DeleteTag.layer,
    RestoreTag.layer,
    SetPinned.layer,
    SetTagColor.layer,
    CloseToast.layer,
    ShowToast.layer,
    UpdateToast.layer,
    SaveSidebar.layer,
    FocusOutOfSidebar.layer,
  ])
);

export const appProps = Effect.all([
  Router.props(AppRoute),
  loadSidebarOpen,
  appleKeyboard,
]).pipe(
  Effect.map(([{ route }, sidebarOpen, appleKeys]) => ({
    route,
    sidebarOpen,
    appleKeys,
  }))
);

const narrow = "@media (max-width: 720px)";

const styles = stylex.create({
  shell: {
    display: "flex",
    flexDirection: "column",
    minHeight: "100dvh",
    color: color.text,
  },
  skipLink: {
    position: "absolute",
    top: space.sm,
    insetInlineStart: space.sm,
    zIndex: 1,
    paddingBlock: space.sm,
    paddingInline: space.md,
    borderRadius: radius.md,
    backgroundColor: color.surfaceEmphasis,
    color: color.textOnEmphasis,
    fontSize: fontSize.sm,
    transform: { default: "translateY(-200%)", ":focus-visible": "none" },
    outline: {
      default: "none",
      ":focus-visible": `${focus.width} solid ${color.focus}`,
    },
    outlineOffset: 2,
  },
  header: {
    viewTransitionName: "app-header",
  },
  headerInner: {
    display: "flex",
    alignItems: "center",
    gap: space.sm,
    minHeight: 52,
    paddingInline: { default: space.md, [narrow]: space.lg },
  },
  sidebarToggle: {
    display: { default: "inline-flex", [narrow]: "none" },
  },
  brand: {
    flexShrink: 0,
    color: color.text,
    fontWeight: 600,
    textDecoration: "none",
    borderRadius: radius.sm,
    outline: {
      default: "none",
      ":focus-visible": `${focus.width} solid ${color.focus}`,
    },
    outlineOffset: 2,
  },
  main: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    flexGrow: 1,
    paddingInline: { default: space.md, [narrow]: 0 },
    paddingBottom: { default: space.md, [narrow]: 0 },
    outline: "none",
  },
});
