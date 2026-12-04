import * as stylex from "@stylexjs/stylex";
import { Effect, Schema } from "effect";
import { Command, Component, Head, Router, UiSchema } from "effect/ui";
import { Html, HtmlCommand, HtmlHead, HtmlSubscription } from "effect/ui/html";
import { Toaster } from "effect/ui/kit";
import { PanelLeft } from "lucide";

import { NotFoundPage } from "#pages/not-found";
import { NotePage } from "#pages/note";
import { NotesIndexPage, PendingDeletes } from "#pages/notes-index";

import {
  DeleteNote,
  deleteFailedToast,
  deleteNote,
  deletedNoteToast,
  deletingNoteToast,
} from "#features/delete-note";
import {
  DeleteTag,
  deleteTag,
  DeleteTagResult,
  deleteTagToasts,
} from "#features/delete-tag";

import { normalizeTag } from "#shared/api";
import { currentDirection, currentLocale } from "#shared/i18n";
import { AppRoute } from "#shared/routes";
import { color, focus, fontSize, radius, space } from "#shared/tokens.stylex";
import {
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
import {
  appleKeyboard,
  FocusOutOfSidebar,
  loadSidebarOpen,
  SaveSidebar,
} from "./sidebar.ts";
import { ToastHost } from "./toast-host.ts";

const AppMessage = UiSchema.TaggedEnum({
  ChangedRoute: { route: AppRoute },
  RequestedDelete: { id: Schema.String, title: Schema.String },
  FinishedDelete: {
    id: Schema.String,
    title: Schema.String,
    failed: Schema.Boolean,
  },
  RequestedDeleteTag: { tag: Schema.String },
  FinishedDeleteTag: { tag: Schema.String, result: DeleteTagResult },
  ToggledSidebar: {},
  RequestedSidebarTip: {},
  ClosedSidebarTip: {},
});

const pending =
  (
    kind: keyof PendingDeletes,
    f: (items: ReadonlyArray<string>) => ReadonlyArray<string>
  ) =>
  (deleting: PendingDeletes): PendingDeletes => ({
    ...deleting,
    [kind]: f(deleting[kind]),
  });

const without = (item: string) => (items: ReadonlyArray<string>) =>
  items.filter((other) => other !== item);

const requestedDelete = ({ id, title }: { id: string; title: string }) =>
  AppMessage.RequestedDelete({ id, title });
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
        .class(sx(styles.container, styles.headerInner))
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

const routeView = (h: H, route: AppRoute, deleting: PendingDeletes) =>
  AppRoute.match(route, {
    Index: (index) => {
      const tag = tagFilter(index.search.tag);
      return NotesIndexPage(h, {
        key: tag === null ? "index" : `index:${tag}`,
        props: { tag, deleting },
        onEmit: {
          RequestedDelete: requestedDelete,
          RequestedDeleteTag: ({ tag }) =>
            AppMessage.RequestedDeleteTag({ tag }),
        },
      });
    },
    Note: (note) =>
      NotePage(h, {
        key: AppRoute.printPath(note),
        props: { id: note.params.id, tag: tagFilter(note.search.tag) },
        onEmit: { RequestedDelete: requestedDelete },
      }),
    NotFound: () => NotFoundPage(h, { key: "not-found" }),
  });

export const App = Html.component({
  name: "App",
  props: Schema.Struct({
    route: AppRoute,
    sidebarOpen: Schema.Boolean,
    appleKeys: Schema.Boolean,
  }),
  model: Schema.Struct({
    route: AppRoute,
    deleting: PendingDeletes,
    sidebarOpen: Schema.Boolean,
    sidebarTip: Schema.Boolean,
    appleKeys: Schema.Boolean,
  }),
  message: AppMessage,
})
  .make({
    init: ($) => ({
      route: $.props.route,
      deleting: { notes: [], tags: [] },
      sidebarOpen: $.props.sidebarOpen,
      sidebarTip: false,
      appleKeys: $.props.appleKeys,
    }),
    update: {
      ChangedRoute: ($, { route }) =>
        $.evolve({ route })
          .run(
            HtmlCommand.focus(MainRef, () => Component.noop, {
              preventScroll: true,
            })
          )
          .viewTransition(["navigate"]),
      // The layout runs deletes, not the page that asked, so one keeps going
      // and still shows its toast after the page is left.
      RequestedDelete: ($, { id, title }) =>
        $.model.deleting.notes.includes(id)
          ? $.model
          : $.evolve({ deleting: pending("notes", (ids) => [...ids, id]) }).run(
              deletingNoteToast(id, title).pipe(Command.asNoop),
              deleteNote(id).pipe(
                Command.map((result) =>
                  AppMessage.FinishedDelete({
                    id,
                    title,
                    failed: result._tag === "FailedDeleteNote",
                  })
                )
              )
            ),
      FinishedDelete: ($, { id, title, failed }) =>
        $.evolve({ deleting: pending("notes", without(id)) }).run(
          (failed ? deleteFailedToast(id, title) : deletedNoteToast(id)).pipe(
            Command.asNoop
          )
        ),
      RequestedDeleteTag: ($, { tag }) =>
        $.model.deleting.tags.includes(tag)
          ? $.model
          : $.evolve({
              deleting: pending("tags", (tags) => [...tags, tag]),
            }).run(
              deleteTag(tag).pipe(
                Command.map((result) =>
                  AppMessage.FinishedDeleteTag({ tag, result })
                )
              )
            ),
      FinishedDeleteTag: ($, { tag, result }) =>
        $.evolve({ deleting: pending("tags", without(tag)) }).run(
          ...deleteTagToasts(tag, result).map((toast) =>
            toast.pipe(Command.asNoop)
          )
        ),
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
    ],
    view: (h, { route, deleting, sidebarOpen, sidebarTip, appleKeys }) =>
      h.div.class(sx(page.root, styles.shell)).children(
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
          .class(sx(styles.container, styles.main, sidebarShell))
          .children(routeView(h, route, deleting)),
        ToastHost(h, { key: "toasts" })
      ),
  })
  .pipe(
    Component.provide([
      Toaster.layer,
      DeleteNote.layer,
      DeleteTag.layer,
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

const styles = stylex.create({
  shell: {
    minHeight: "100vh",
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
  container: {
    boxSizing: "border-box",
    maxWidth: 1040,
    marginInline: "auto",
    paddingInline: space.xl,
  },
  header: {
    borderBottomWidth: 1,
    borderBottomStyle: "solid",
    borderBottomColor: color.border,
    viewTransitionName: "app-header",
  },
  headerInner: {
    display: "flex",
    alignItems: "center",
    gap: space.md,
    minHeight: 52,
    paddingBlock: space.xs,
  },
  sidebarToggle: {
    display: { default: "inline-flex", "@media (max-width: 720px)": "none" },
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
    paddingBlock: space.xxl,
    outline: "none",
  },
});
