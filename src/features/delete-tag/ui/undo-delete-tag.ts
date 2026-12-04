import type { ToastItem } from "effect/ui/kit";

import { Schema } from "effect";
import { Command, Component } from "effect/ui";
import { Html } from "effect/ui/html";
import { ToastProvider } from "effect/ui/kit";

import { pendingButton } from "#shared/ui";

import { RestoreTag } from "../api/restore-tag.ts";
import { DeletedTag, deletedTagOf } from "../model/deleted-tag.ts";
import { UndoDeleteTagMessage } from "../model/messages.ts";
import { t } from "./copy.ts";

const refetchBudget = "5 seconds";

export const UndoDeleteTagNoDeps = Html.component({
  name: "UndoDeleteTag",
  props: Schema.Struct({ toastId: Schema.String, deleted: DeletedTag }),
  model: Schema.Struct({ restoring: Schema.Boolean }),
  message: UndoDeleteTagMessage,
}).make({
  init: () => ({ restoring: false }),
  update: {
    ClickedUndo: ($) =>
      $.model.restoring
        ? $.model
        : $.set({ restoring: true }).run(
            RestoreTag.make($.props.deleted).pipe(
              Command.afterRefetch(refetchBudget)
            )
          ),
    SucceededRestoreTag: ($) =>
      $.send(ToastProvider, { _tag: "RequestedClose", id: $.props.toastId }),
    FailedRestoreTag: ($) =>
      $.set({ restoring: false }).send(ToastProvider, {
        _tag: "RequestedUpdate",
        id: $.props.toastId,
        description: t("undoFailed"),
        timeout: 0,
        type: "error",
      }),
  },
  view: (h, model) =>
    pendingButton(h, "secondary", {
      label: t("undo"),
      pending: model.restoring,
    }).on("click", UndoDeleteTagMessage.ClickedUndo()),
});

const UndoDeleteTag = UndoDeleteTagNoDeps.pipe(
  Component.provide(RestoreTag.layer)
);

export const undoDeleteTag = <M>(h: Html.H<M>, toast: ToastItem) => {
  const deleted = deletedTagOf(toast.id);
  return deleted === null
    ? null
    : UndoDeleteTag(h, {
        key: `undo-${toast.id}`,
        props: { toastId: toast.id, deleted },
      });
};
