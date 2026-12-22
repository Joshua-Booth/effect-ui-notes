import { Case } from "effect/ui/testing";

import { Notes } from "#shared/api";
import { atUrl, sampleNotes, worstCaseNote } from "#shared/testing";

import { NotesIndexPage } from "../notes-index-page.ts";

const unpinned = sampleNotes.map((note) => ({ ...note, pinned: false }));

export const NotesIndexPageCases = Case.make(NotesIndexPage, {
  loading: {
    props: {
      tag: null,
      search: "",
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/", Notes.layerPending),
  },
  failed: {
    props: {
      tag: null,
      search: "",
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/", Notes.layerUnavailable()),
  },
  empty: {
    props: {
      tag: null,
      search: "",
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/", Notes.layerMemory([])),
  },
  list: {
    props: {
      tag: null,
      search: "",
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/", Notes.layerMemory(unpinned)),
  },
  withPinned: {
    props: {
      tag: null,
      search: "",
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/", Notes.layerMemory(sampleNotes)),
  },
  tagged: {
    props: {
      tag: "travel",
      search: "",
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/?tag=travel", Notes.layerMemory(sampleNotes)),
  },
  worstCase: {
    props: {
      tag: worstCaseNote.tags[0]!,
      search: "",
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl(
      `/?tag=${encodeURIComponent(worstCaseNote.tags[0]!)}`,
      Notes.layerMemory([worstCaseNote, ...unpinned])
    ),
  },
  searched: {
    props: {
      tag: null,
      search: "ferry",
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/?q=ferry", Notes.layerMemory(sampleNotes)),
  },
  searchedEmpty: {
    props: {
      tag: null,
      search: "zebra",
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/?q=zebra", Notes.layerMemory(sampleNotes)),
  },
  taggedEmpty: {
    props: {
      tag: "work",
      search: "",
      deleting: { notes: [], tags: [] },
      pins: [],
      creation: null,
    },
    layer: atUrl("/?tag=work", Notes.layerMemory(sampleNotes)),
  },
});
