import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { KeyValueStore } from "effect/persistence";

import { UnconfirmedNotes } from "../unconfirmed-notes.ts";

const ferry = { id: "n1", tag: "travel", title: "Ferry times" };

const open = <A, E>(use: Effect.Effect<A, E, UnconfirmedNotes>) =>
  Effect.provide(use, UnconfirmedNotes.layer);

const idOfFerry = Effect.flatMap(UnconfirmedNotes, (notes) =>
  notes.idOf("travel", "Ferry times")
);

describe("UnconfirmedNotes", () => {
  it.effect("still has a note's id after a reload, until it's confirmed", () =>
    Effect.gen(function* () {
      yield* open(
        Effect.flatMap(UnconfirmedNotes, (notes) => notes.add(ferry))
      );
      assert.strictEqual(yield* open(idOfFerry), "n1");

      yield* open(
        Effect.flatMap(UnconfirmedNotes, (notes) => notes.confirm("n1"))
      );
      assert.isUndefined(yield* open(idOfFerry));
    }).pipe(Effect.provide(KeyValueStore.layerMemory))
  );

  it.effect("tells notes apart by their title and list", () =>
    Effect.gen(function* () {
      const notes = yield* UnconfirmedNotes;
      yield* notes.add(ferry);
      assert.isUndefined(yield* notes.idOf(null, "Ferry times"));
      assert.isUndefined(yield* notes.idOf("travel", "Packing list"));
    }).pipe(open, Effect.provide(KeyValueStore.layerMemory))
  );

  it.effect("starts empty when what's stored can't be read", () =>
    Effect.gen(function* () {
      const store = yield* KeyValueStore.KeyValueStore;
      yield* store.set("notes:unconfirmed", "not json");
      assert.isUndefined(yield* open(idOfFerry));
    }).pipe(Effect.provide(KeyValueStore.layerMemory))
  );
});
