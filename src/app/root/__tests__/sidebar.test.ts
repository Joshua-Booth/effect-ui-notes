import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { KeyValueStore } from "effect/persistence";

import { loadSidebarOpen } from "../sidebar.ts";

const storing = (value: string | null) =>
  Effect.gen(function* () {
    if (value !== null) {
      const store = yield* KeyValueStore.KeyValueStore;
      yield* store.set("notes:sidebar-open", value);
    }
    return yield* loadSidebarOpen;
  }).pipe(Effect.provide(KeyValueStore.layerMemory));

describe("loadSidebarOpen", () => {
  it.effect("opens the sidebar when nothing is stored", () =>
    Effect.map(storing(null), (open) => assert.isTrue(open))
  );

  it.effect("keeps a sidebar hidden that was hidden", () =>
    Effect.map(storing("false"), (open) => assert.isFalse(open))
  );

  it.effect("opens the sidebar when what's stored isn't a yes or no", () =>
    Effect.map(storing("maybe"), (open) => assert.isTrue(open))
  );
});
