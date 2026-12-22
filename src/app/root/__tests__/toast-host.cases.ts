import type { ToastData } from "effect/ui/kit";

import { Effect, Layer } from "effect";
import { Toaster } from "effect/ui/kit";
import { Case } from "effect/ui/testing";

import { ToastHost } from "../toast-host.ts";

const deletedNote: ToastData = {
  id: "deleted-1",
  title: "Deleted “Groceries”.",
  timeout: 0,
};

const deletedTag: ToastData = {
  id: "deleted-2",
  title: "Deleted the tag “shopping”.",
  timeout: 0,
};

const undoNote = { toastId: "deleted-1", pending: false };
const undoTag = { toastId: "deleted-2", pending: false };

const showing = (...toasts: ReadonlyArray<ToastData>) =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      const toaster = yield* Toaster;
      yield* Effect.forEach(toasts, toaster.add, { discard: true });
    })
  ).pipe(Layer.provideMerge(Toaster.layer));

export const ToastHostCases = Case.make(ToastHost, {
  empty: { props: { undos: [] }, layer: showing() },
  deletedNote: { props: { undos: [undoNote] }, layer: showing(deletedNote) },
  deletedNoteAndTag: {
    props: { undos: [undoNote, undoTag] },
    layer: showing(deletedNote, deletedTag),
  },
  undoing: {
    props: { undos: [{ ...undoNote, pending: true }] },
    layer: showing({ ...deletedNote, type: "loading" }),
  },
  undoFailed: {
    props: { undos: [undoNote] },
    layer: showing({
      ...deletedNote,
      description: "Couldn't bring the note back. Try again.",
      type: "error",
    }),
  },
  deleteFailed: {
    props: { undos: [] },
    layer: showing({
      ...deletedNote,
      title: "Couldn't delete “Groceries”. Try again.",
      type: "error",
    }),
  },
});
