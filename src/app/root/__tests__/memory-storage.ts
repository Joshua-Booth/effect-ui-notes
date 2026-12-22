import { Layer } from "effect";
import { KeyValueStore } from "effect/persistence";

import { UnconfirmedNotes } from "#pages/notes-index";

export const memoryStorage = UnconfirmedNotes.layer.pipe(
  Layer.provideMerge(KeyValueStore.layerMemory)
);
