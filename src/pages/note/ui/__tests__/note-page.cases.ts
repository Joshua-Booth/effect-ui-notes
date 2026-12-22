import { Effect, Layer, Option } from "effect";
import { AtomRegistry } from "effect/reactivity";
import { Router } from "effect/ui";
import { Case } from "effect/ui/testing";

import { NotePreview } from "#entities/note";

import { type Note, Notes, summarize } from "#shared/api";
import { AppRoute } from "#shared/routes";
import { atUrl, sampleNotes, worstCaseNote } from "#shared/testing";

import { NotePage } from "../note-page.ts";

const props = { id: "groceries", tag: null, pins: [] };

const previewing = (note: Note) =>
  Layer.effect(
    AtomRegistry.AtomRegistry,
    Effect.sync(() => {
      const registry = AtomRegistry.make();
      registry.set(NotePreview.atom, Option.some(summarize(note)));
      return registry;
    })
  );

const loadingAfterList = (note: Note) =>
  Layer.mergeAll(
    Router.memory({ routes: AppRoute, url: `/notes/${note.id}` }),
    previewing(note),
    Notes.layerPending
  );
const url = "/notes/groceries";
const fromTag = "/notes/groceries?tag=shopping";

export const NotePageCases = Case.make(NotePage, {
  loading: { props, layer: atUrl(url, Notes.layerPending) },
  loadingFromList: { props, layer: loadingAfterList(sampleNotes[0]!) },
  loadingOtherPreview: { props, layer: loadingAfterList(sampleNotes[1]!) },
  loaded: { props, layer: atUrl(url, Notes.layerMemory(sampleNotes)) },
  notFound: { props, layer: atUrl(url, Notes.layerMemory([])) },
  unavailable: { props, layer: atUrl(url, Notes.layerUnavailable()) },
  offline: {
    props,
    model: { deleting: false, online: false, deleteTip: false },
    layer: atUrl(url, Notes.layerUnavailable()),
  },
  worstCase: {
    props: { id: worstCaseNote.id, tag: worstCaseNote.tags[0]!, pins: [] },
    layer: atUrl(
      `/notes/${worstCaseNote.id}`,
      Notes.layerMemory([worstCaseNote, ...sampleNotes])
    ),
  },
  openedFromTag: {
    props: { id: "groceries", tag: "shopping", pins: [] },
    layer: atUrl(fromTag, Notes.layerMemory(sampleNotes)),
  },
});
