import type { RestoreProblem, UndoState } from "./messages.ts";

import type { Note } from "#shared/api";

const toastPrefix = "deleted-note:";

export const deletedNoteToastId = (id: string): string => `${toastPrefix}${id}`;

export const deletedNoteId = (toastId: string): string | null =>
  toastId.startsWith(toastPrefix) ? toastId.slice(toastPrefix.length) : null;

interface ToastState {
  readonly type?: string | undefined;
  readonly description?: string | undefined;
}

// The delete's toast shows while the delete runs, with the `loading` type
// holding its timer, and becomes the error if the delete fails. A failed Undo
// reports in the description instead, and leaves the title as it was.
export const deleteRunning = ({ type }: ToastState) => type === "loading";

export const deleteFailed = ({ type, description }: ToastState) =>
  type === "error" && description === undefined;

interface Undo {
  readonly undo: UndoState;
  readonly problem: RestoreProblem | null;
}

// A restore sent while the delete is still on its way could reach the server
// first, so Undo waits for the delete.
export const undoStep = (
  { undo, problem }: Undo,
  deleting: boolean
): "ignore" | "wait" | "restore" => {
  if (undo !== "idle" || problem === "gone") return "ignore";
  return deleting ? "wait" : "restore";
};

export const withoutNote =
  (id: string) =>
  (notes: ReadonlyArray<Note>): ReadonlyArray<Note> =>
    notes.filter((note) => note.id !== id);
