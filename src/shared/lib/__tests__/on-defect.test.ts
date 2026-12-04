import { assert, describe, it } from "@effect/vitest";
import { Effect, Exit } from "effect";

import { onDefect } from "../on-defect.ts";

describe("onDefect", () => {
  it.effect("turns a defect into the given message", () =>
    Effect.gen(function* () {
      const result = yield* Effect.die(new Error("boom")).pipe(
        onDefect("Failed")
      );
      assert.strictEqual(result, "Failed");
    })
  );

  it.effect("leaves typed failures and successes alone", () =>
    Effect.gen(function* () {
      const failed = yield* Effect.exit(
        Effect.fail("NotFound").pipe(onDefect("Failed"))
      );
      assert.deepStrictEqual(failed, Exit.fail("NotFound"));
      assert.strictEqual(
        yield* Effect.succeed("Saved").pipe(onDefect("Failed")),
        "Saved"
      );
    })
  );
});
