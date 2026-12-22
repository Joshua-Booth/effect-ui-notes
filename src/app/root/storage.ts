import { Layer } from "effect";
import { KeyValueStore } from "effect/persistence";

import { UnconfirmedNotes } from "#pages/notes-index";

// Reading site storage throws where the browser blocks it. The app then forgets
// on reload instead of stopping.
const storageLayer = (read: () => Storage) =>
  KeyValueStore.layerStorage(read).pipe(
    Layer.catchCause(() => KeyValueStore.layerMemory)
  );

// Unconfirmed notes outlive a reload, but not the tab.
export const browserStorage = Layer.merge(
  storageLayer(() => localStorage),
  UnconfirmedNotes.layer.pipe(Layer.provide(storageLayer(() => sessionStorage)))
);
