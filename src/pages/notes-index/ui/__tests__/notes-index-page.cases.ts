import { Case } from "effect/ui/testing";

import { Notes } from "#shared/api";
import { atUrl, sampleNotes, worstCaseNote } from "#shared/testing";

import { NotesIndexPage } from "../notes-index-page.ts";

const unpinned = sampleNotes.map((note) => ({ ...note, pinned: false }));

export const NotesIndexPageCases = Case.make(NotesIndexPage, {
  loading: {
    props: {
      tag: null,
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/", Notes.layerPending),
  },
  failed: {
    props: {
      tag: null,
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/", Notes.layerUnavailable()),
  },
  empty: {
    props: {
      tag: null,
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/", Notes.layerMemory([])),
  },
  list: {
    props: {
      tag: null,
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/", Notes.layerMemory(unpinned)),
  },
  withPinned: {
    props: {
      tag: null,
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/", Notes.layerMemory(sampleNotes)),
  },
  tagged: {
    props: {
      tag: "travel",
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/?tag=travel", Notes.layerMemory(sampleNotes)),
  },
  worstCase: {
    props: {
      tag: worstCaseNote.tags[0]!,
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl(
      `/?tag=${encodeURIComponent(worstCaseNote.tags[0]!)}`,
      Notes.layerMemory([worstCaseNote, ...unpinned])
    ),
  },
  taggedEmpty: {
    props: {
      tag: "work",
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/?tag=work", Notes.layerMemory(sampleNotes)),
  },
});
