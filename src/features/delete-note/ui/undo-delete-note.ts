import type { ToastItem } from "effect/ui/kit";

import { Schema, Stream } from "effect";
import { Command, Component, Subscription, View } from "effect/ui";
import { Html } from "effect/ui/html";
import { ToastProvider } from "effect/ui/kit";

import { pendingButton } from "#shared/ui";

import { RestoreNote } from "../api/restore-note.ts";
import {
  deletedNoteId,
  deleteFailed,
  deleteRunning,
  undoStep,
} from "../model/deleted-note.ts";
import {
  RestoreProblem,
  UndoDeleteNoteMessage,
  UndoState,
} from "../model/messages.ts";
import { t } from "./copy.ts";

const refetchBudget = "5 seconds";

const problemText = (problem: RestoreProblem) =>
  problem === "gone" ? t("undoGone") : t("undoFailed");

const restore = (id: string) =>
  RestoreNote.make({ id }).pipe(Command.afterRefetch(refetchBudget));

export const UndoDeleteNoteNoDeps = Html.component({
  name: "UndoDeleteNote",
  props: Schema.Struct({
    toastId: Schema.String,
    id: Schema.String,
    deleting: Schema.Boolean,
  }),
  model: Schema.Struct({
    undo: UndoState,
    problem: Schema.NullOr(RestoreProblem),
  }),
  message: UndoDeleteNoteMessage,
}).make({
  init: () => ({ undo: "idle" as const, problem: null }),
  update: {
    ClickedUndo: ($) => {
      switch (undoStep($.model, $.props.deleting)) {
        case "ignore":
          return $.model;
        case "wait":
          return $.evolve({ undo: "waiting" });
        case "restore":
          return $.evolve({ undo: "restoring" }).run(restore($.props.id));
      }
    },
    FinishedDelete: ($) =>
      $.model.undo === "waiting"
        ? $.evolve({ undo: "restoring" }).run(restore($.props.id))
        : $.model,
    SucceededRestoreNote: ($) =>
      $.send(ToastProvider, { _tag: "RequestedClose", id: $.props.toastId }),
    FailedRestoreNote: ($, { problem }) =>
      $.set({ undo: "idle", problem }).send(ToastProvider, {
        _tag: "RequestedUpdate",
        id: $.props.toastId,
        description: problemText(problem),
        timeout: 0,
        type: "error",
      }),
  },
  subscriptions: ({ model, props }) =>
    model.undo === "waiting" && !props.deleting
      ? [
          Subscription.make("deleted", props.id, () =>
            Stream.make(UndoDeleteNoteMessage.FinishedDelete())
          ),
        ]
      : [],
  view: (h, model) =>
    model.problem === "gone"
      ? View.text("")
      : pendingButton(h, "secondary", {
          label: t("undo"),
          pending: model.undo !== "idle",
        }).on("click", UndoDeleteNoteMessage.ClickedUndo()),
});

const UndoDeleteNote = UndoDeleteNoteNoDeps.pipe(
  Component.provide(RestoreNote.layer)
);

export const undoDeleteNote = <M>(h: Html.H<M>, toast: ToastItem) => {
  const id = deletedNoteId(toast.id);
  return id === null || deleteFailed(toast)
    ? null
    : UndoDeleteNote(h, {
        key: `undo-${toast.id}`,
        props: { toastId: toast.id, id, deleting: deleteRunning(toast) },
      });
};
