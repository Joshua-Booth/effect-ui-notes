import { Effect, Layer, Option, Schema } from "effect";
import { KeyValueStore } from "effect/persistence";
import { Command } from "effect/ui";

const key = "notes:sidebar-open";

const sidebarStore = Effect.map(KeyValueStore.KeyValueStore, (store) =>
  KeyValueStore.toSchemaStore(store, Schema.Boolean)
);

export const loadSidebarOpen = sidebarStore.pipe(
  Effect.flatMap((store) => store.get(key)),
  Effect.map(Option.getOrElse(() => true)),
  Effect.orElseSucceed(() => true)
);

export class SaveSidebar extends Command.Service<SaveSidebar>()(
  "app/SaveSidebar",
  { args: { open: Schema.Boolean } }
) {
  static readonly layer = this.toLayer(
    Effect.map(
      sidebarStore,
      (store) =>
        ({ open }) =>
          Effect.ignore(store.set(key, open))
    )
  );
}

// Reading localStorage throws where the browser blocks site storage. The
// sidebar then forgets its state on reload instead of stopping the app.
export const browserStorage = KeyValueStore.layerStorage(
  () => localStorage
).pipe(Layer.catchCause(() => KeyValueStore.layerMemory));
