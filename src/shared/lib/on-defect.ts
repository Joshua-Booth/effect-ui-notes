import { Effect } from "effect";

export const onDefect =
  <B>(message: B) =>
  <A, E, R>(self: Effect.Effect<A, E, R>): Effect.Effect<A | B, E, R> =>
    Effect.catchDefect(self, (defect) =>
      Effect.as(
        Effect.logError(
          "A Command crashed, so its component gets its failure message instead.",
          defect
        ),
        message
      )
    );
