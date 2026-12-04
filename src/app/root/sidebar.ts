import { Effect, Layer, Option, Schema } from "effect";
import { KeyValueStore } from "effect/persistence";
import { Command } from "effect/ui";

import { sidebarId } from "#shared/ui";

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

// Hiding the sidebar would leave focus on a hidden element, so focus inside
// it moves to the button that shows it again. Effect UI has no command that
// asks where focus is, and its test host has no document, where this does
// nothing.
export class FocusOutOfSidebar extends Command.Service<FocusOutOfSidebar>()(
  "app/FocusOutOfSidebar",
  { args: {} }
) {
  static readonly layer = this.toLayer(
    Effect.succeed(() =>
      Effect.sync(() => {
        if (typeof document === "undefined") {
          return;
        }
        if (document.activeElement?.closest(`#${sidebarId}`)) {
          document
            .querySelector<HTMLElement>(`[aria-controls="${sidebarId}"]`)
            ?.focus();
        }
      })
    )
  );
}

// Apple keyboards use ⌘ where others use Ctrl. An iPad reports a Mac.
export const appleKeyboard = Effect.sync(() =>
  /Mac|iPhone|iPad|iPod/.test(navigator.userAgent)
);

// Reading localStorage throws where the browser blocks site storage. The
// sidebar then forgets its state on reload instead of stopping the app.
export const browserStorage = KeyValueStore.layerStorage(
  () => localStorage
).pipe(Layer.catchCause(() => KeyValueStore.layerMemory));
