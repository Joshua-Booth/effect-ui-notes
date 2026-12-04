import type { ToastData } from "effect/ui/kit";

import { Effect, Layer } from "effect";
import { Toaster } from "effect/ui/kit";
import { Case } from "effect/ui/testing";

import { Notes } from "#shared/api";
import { sampleNotes } from "#shared/testing";

import { ToastHost } from "../toast-host.ts";

const deletedNote: ToastData = {
  id: "deleted-note:groceries",
  title: "Deleted “Groceries”.",
  timeout: 0,
};

const deletedTag: ToastData = {
  id: 'deleted-tag:{"tag":"shopping","ids":["groceries"]}',
  title: "Deleted the tag “shopping”.",
  timeout: 0,
};

const showing = (toasts: ReadonlyArray<ToastData>, notes: Layer.Layer<Notes>) =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      const toaster = yield* Toaster;
      yield* Effect.forEach(toasts, toaster.add, { discard: true });
    })
  ).pipe(Layer.provideMerge(Toaster.layer), Layer.merge(notes));

export const ToastHostCases = Case.make(ToastHost, {
  empty: { props: {}, layer: showing([], Notes.layerMemory(sampleNotes)) },
  deletedNote: {
    props: {},
    layer: showing([deletedNote], Notes.layerMemory(sampleNotes)),
  },
  deletedNoteAndTag: {
    props: {},
    layer: showing([deletedNote, deletedTag], Notes.layerMemory(sampleNotes)),
  },
  undoFailed: {
    props: {},
    layer: showing(
      [
        {
          ...deletedNote,
          description: "Couldn't bring the note back. Try again.",
          type: "error",
        },
      ],
      Notes.layerUnavailable()
    ),
  },
  unreachable: {
    props: {},
    layer: showing([deletedNote], Notes.layerUnavailable()),
  },
  deletingNote: {
    props: {},
    layer: showing(
      [{ ...deletedNote, type: "loading" }],
      Notes.layerMemory(sampleNotes)
    ),
  },
  deleteFailed: {
    props: {},
    layer: showing(
      [
        {
          ...deletedNote,
          title: "Couldn't delete “Groceries”. Try again.",
          type: "error",
        },
      ],
      Notes.layerMemory(sampleNotes)
    ),
  },
});
