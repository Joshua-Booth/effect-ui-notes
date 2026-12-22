import { Effect, Option } from "effect";

import { ApiUnavailable } from "./errors.ts";

const checkTimeout = "5 seconds";

const isUnavailable = (error: unknown) => error instanceof ApiUnavailable;

// A write can land and lose its answer on the way back. So before it counts as
// failed, `landed` reads the server's copy and gives the answer the write would
// have had, or none if it didn't land. It reads rather than writes again,
// because a repeat could undo something newer.
export const confirmLost =
  <A, E>(landed: Effect.Effect<Option.Option<A>, E>) =>
  <B, E2>(write: Effect.Effect<B, E2>): Effect.Effect<A | B, E | E2> =>
    Effect.catchIf(write, isUnavailable, (lost) =>
      landed.pipe(
        Effect.timeoutOrElse({
          duration: checkTimeout,
          orElse: () => Effect.succeed(Option.none<A>()),
        }),
        Effect.flatMap(Effect.fromOption(() => lost))
      )
    );
