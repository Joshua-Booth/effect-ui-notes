import { assert, layer } from "@effect/vitest";
import { Effect, Layer } from "effect";

import { Notes } from "#shared/api";
import { makeNote } from "#shared/testing";

import { SetTagColorResult as Msg } from "../../model/tag-color-messages.ts";
import { SetTagColor } from "../set-tag-color.ts";

const trip = makeNote({ id: "trip", title: "Trip", tags: ["travel"] });

layer(SetTagColor.layer.pipe(Layer.provideMerge(Notes.layerMemory([trip]))), {
  buildPerTest: true,
})("SetTagColor", (it) => {
  it.effect("saves the colour through Notes and reports success", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      assert.deepStrictEqual(
        yield* SetTagColor.make({ tag: "Travel", color: "#16A34A" }).effect,
        Msg.SucceededSetTagColor()
      );
      assert.deepStrictEqual(yield* notes.listTags(), [
        { name: "travel", count: 1, color: "#16a34a" },
      ]);

      assert.deepStrictEqual(
        yield* SetTagColor.make({ tag: "travel", color: null }).effect,
        Msg.SucceededSetTagColor()
      );
      assert.deepStrictEqual(yield* notes.listTags(), [
        { name: "travel", count: 1, color: null },
      ]);
    })
  );

  it.effect("turns a refused save into a failure message", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual(
        yield* SetTagColor.make({ tag: "travel", color: "red" }).effect,
        Msg.FailedSetTagColor()
      );
    })
  );
});
