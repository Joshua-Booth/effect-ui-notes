import {
  deleteFailedToast,
  deletedNoteToast,
  undoFailedToast,
} from "#features/delete-note";
import {
  deletedTagToast,
  deleteTagFailedToast,
  undoTagFailedToast,
} from "#features/delete-tag";

import { CloseToast, UpdateToast } from "#shared/ui";

import { DeletedItem, type Notice } from "./deletions.ts";

// The `loading` type holds the toast's timer while the Undo runs.
const undoingToast = (toastId: string) =>
  UpdateToast.make({
    toast: { id: toastId, description: undefined, type: "loading" },
  });

const closeToast = (toastId: string) => CloseToast.make({ id: toastId });

const noteToasts = {
  deleted: deletedNoteToast,
  deleteFailed: deleteFailedToast,
  undoing: undoingToast,
  undone: closeToast,
  undoFailed: (toastId: string, title: string) =>
    undoFailedToast(toastId, title, "failed"),
  undoGone: (toastId: string, title: string) =>
    undoFailedToast(toastId, title, "gone"),
} satisfies Record<Notice, unknown>;

const tagToasts = {
  deleted: deletedTagToast,
  deleteFailed: deleteTagFailedToast,
  undoing: undoingToast,
  undone: closeToast,
  undoFailed: undoTagFailedToast,
  undoGone: undoTagFailedToast,
} satisfies Record<Notice, unknown>;

export const deletionToast = (
  toastId: string,
  item: DeletedItem,
  notice: Notice
) =>
  DeletedItem.match(item, {
    Note: ({ title }) => noteToasts[notice](toastId, title),
    Tag: ({ tag }) => tagToasts[notice](toastId, tag),
  });
