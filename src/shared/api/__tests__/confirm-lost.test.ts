import { assert, describe, it } from "@effect/vitest";
import { Effect, Fiber } from "effect";
import { TestClock } from "effect/testing";

import { ApiUnavailable, confirmLost, NoteNotFound } from "../index.ts";

const lost = new ApiUnavailable({ reason: "no answer" });
const gone = new NoteNotFound({ id: "n1" });
const unasked = Effect.die("It shouldn't ask the server.");

describe("confirmLost", () => {
  it.effect("doesn't ask about a write that got its answer", () =>
    Effect.gen(function* () {
      const saved = Effect.succeed("saved").pipe(confirmLost(unasked));
      assert.strictEqual(yield* saved, "saved");
      const refused = Effect.fail(gone).pipe(confirmLost(unasked), Effect.flip);
      assert.strictEqual(yield* refused, gone);
    })
  );

  it.effect("gives the answer a write that landed would have had", () =>
    Effect.gen(function* () {
      const landed = Effect.succeedSome("saved");
      const answer = yield* Effect.fail(lost).pipe(confirmLost(landed));
      assert.strictEqual(answer, "saved");
    })
  );

  it.effect("passes on what the server says about the note", () =>
    Effect.gen(function* () {
      const answer = Effect.fail(lost).pipe(confirmLost(Effect.fail(gone)));
      assert.strictEqual(yield* Effect.flip(answer), gone);
    })
  );

  it.effect("fails when the write didn't land, or the server can't say", () =>
    Effect.gen(function* () {
      for (const landed of [Effect.succeedNone, Effect.fail(lost)]) {
        const answer = Effect.fail(lost).pipe(confirmLost(landed));
        assert.strictEqual(yield* Effect.flip(answer), lost);
      }
    })
  );

  it.effect("stops asking after 5 seconds", () =>
    Effect.gen(function* () {
      const asking = yield* Effect.fail(lost).pipe(
        confirmLost(Effect.never),
        Effect.flip,
        Effect.forkChild
      );
      yield* TestClock.adjust("4 seconds");
      assert.isUndefined(asking.pollUnsafe());
      yield* TestClock.adjust("1 second");
      assert.strictEqual(yield* Fiber.join(asking), lost);
    })
  );
});
