import { Effect, Layer } from "effect";
import { Case } from "effect/ui/testing";

import { ApiUnavailable, Notes } from "#shared/api";
import { atUrl, sampleNotes, worstCaseNote } from "#shared/testing";

import { NotesIndexPage } from "../notes-index-page.ts";

const unpinned = sampleNotes.map((note) => ({ ...note, pinned: false }));

const downAfterFirstLoad = Layer.effect(
  Notes,
  Effect.gen(function* () {
    const notes = yield* Notes;
    const down = Effect.fail(new ApiUnavailable({ reason: "Failed to fetch" }));
    let lists = 0;
    let tags = 0;
    return {
      ...notes,
      list: (options) => (lists++ === 0 ? notes.list(options) : down),
      listTags: () => (tags++ === 0 ? notes.listTags() : down),
      setPinned: () => down,
    } satisfies Notes["Service"];
  })
).pipe(Layer.provide(Notes.layerMemory(unpinned)));

export const NotesIndexPageCases = Case.make(NotesIndexPage, {
  loading: {
    props: { tag: null, deleting: { notes: [], tags: [] } },
    layer: atUrl("/", Notes.layerPending),
  },
  failed: {
    props: { tag: null, deleting: { notes: [], tags: [] } },
    layer: atUrl("/", Notes.layerUnavailable()),
  },
  empty: {
    props: { tag: null, deleting: { notes: [], tags: [] } },
    layer: atUrl("/", Notes.layerMemory([])),
  },
  list: {
    props: { tag: null, deleting: { notes: [], tags: [] } },
    layer: atUrl("/", Notes.layerMemory(unpinned)),
  },
  withPinned: {
    props: { tag: null, deleting: { notes: [], tags: [] } },
    layer: atUrl("/", Notes.layerMemory(sampleNotes)),
  },
  serverGoesDown: {
    props: { tag: null, deleting: { notes: [], tags: [] } },
    layer: atUrl("/", downAfterFirstLoad),
  },
  tagged: {
    props: { tag: "travel", deleting: { notes: [], tags: [] } },
    layer: atUrl("/?tag=travel", Notes.layerMemory(sampleNotes)),
  },
  worstCase: {
    props: { tag: worstCaseNote.tags[0]!, deleting: { notes: [], tags: [] } },
    layer: atUrl(
      `/?tag=${encodeURIComponent(worstCaseNote.tags[0]!)}`,
      Notes.layerMemory([worstCaseNote, ...unpinned])
    ),
  },
  taggedEmpty: {
    props: { tag: "work", deleting: { notes: [], tags: [] } },
    layer: atUrl("/?tag=work", Notes.layerMemory(sampleNotes)),
  },
});
