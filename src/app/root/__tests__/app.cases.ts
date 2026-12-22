import { Effect, Layer, Option } from "effect";
import { KeyValueStore } from "effect/persistence";
import { Case } from "effect/ui/testing";

import { ApiUnavailable, Notes } from "#shared/api";
import { AppRoute } from "#shared/routes";
import { atUrl, sampleNotes } from "#shared/testing";

import { App } from "../app.ts";

const unpinned = sampleNotes.map((note) => ({ ...note, pinned: false }));

const down = Effect.fail(new ApiUnavailable({ reason: "Failed to fetch" }));

const downAfterFirstLoad = Layer.effect(
  Notes,
  Effect.gen(function* () {
    const notes = yield* Notes;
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

const sampleNotesWith = (
  change: (notes: Notes["Service"]) => Partial<Notes["Service"]>
) =>
  Layer.effect(
    Notes,
    Effect.map(Notes, (notes) => ({ ...notes, ...change(notes) }))
  ).pipe(Layer.provide(Notes.layerMemory(sampleNotes)));

const cannotRestore = sampleNotesWith(() => ({ restore: () => down }));

const slowRestore = sampleNotesWith((notes) => ({
  restore: (id) => Effect.delay(notes.restore(id), "1 second"),
}));

const pendingCreate = sampleNotesWith(() => ({ create: () => Effect.never }));

interface Options {
  readonly sidebarOpen?: boolean;
  readonly notes?: Layer.Layer<Notes>;
}

const at = (
  url: string,
  { sidebarOpen = true, notes = Notes.layerMemory(sampleNotes) }: Options = {}
) => ({
  props: {
    route: Option.getOrThrow(AppRoute.parse(url)),
    sidebarOpen,
    appleKeys: true,
  },
  layer: Layer.merge(atUrl(url, notes), KeyValueStore.layerMemory),
});

export const AppCases = Case.make(App, {
  index: at("/"),
  nothingPinned: at("/", { notes: Notes.layerMemory(unpinned) }),
  serverGoesDown: at("/", { notes: downAfterFirstLoad }),
  cannotRestore: at("/", { notes: cannotRestore }),
  slowRestore: at("/", { notes: slowRestore }),
  pendingCreate: at("/", { notes: pendingCreate }),
  note: at("/notes/groceries"),
  notFound: at("/settings"),
  tagged: at("/?tag=travel"),
  taggedMixedCase: at("/?tag=%20Shopping%20"),
  sidebarClosed: at("/", { sidebarOpen: false }),
});
