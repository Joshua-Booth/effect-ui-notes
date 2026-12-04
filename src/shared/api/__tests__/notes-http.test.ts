import { assert, describe, it } from "@effect/vitest";
import { Effect, Fiber, Layer } from "effect";
import { HttpClient, HttpClientRequest } from "effect/http";
import { TestClock } from "effect/testing";

import { Notes } from "../index.ts";

const hanging = HttpClient.make(() => Effect.never).pipe(
  HttpClient.mapRequest(HttpClientRequest.prependUrl("http://notes.test"))
);

const neverAnswers = Notes.layerHttp.pipe(
  Layer.provide(Layer.succeed(HttpClient.HttpClient, hanging))
);

describe("Notes.layerHttp", () => {
  it.effect(
    "gives up on a request that never answers, as if the server were unreachable",
    () =>
      Effect.gen(function* () {
        const notes = yield* Notes;
        const listing = yield* Effect.forkChild(Effect.flip(notes.list({})));
        yield* TestClock.adjust("14 seconds");
        assert.isUndefined(listing.pollUnsafe());
        yield* TestClock.adjust("1 second");
        const error = yield* Fiber.join(listing);
        assert.strictEqual(error._tag, "ApiUnavailable");
      }).pipe(Effect.provide(neverAnswers))
  );
});
