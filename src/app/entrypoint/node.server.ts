import { NodeHttpServer, NodeRuntime } from "@effect/platform-node";
import { Config, Effect, Layer, Random } from "effect";
import { HttpRouter } from "effect/http";
import { createServer } from "node:http";

import { Database, NotesRepo } from "#shared/db";

import { ApiRoutes } from "../api-routes/index.server.ts";
import { addSampleNotesIfEmpty } from "./sample-notes.server.ts";

const Server = Effect.gen(function* () {
  const port = yield* Config.Port("API_PORT").pipe(Config.withDefault(4000));
  const dataDir = yield* Config.String("DATA_DIR").pipe(
    Config.withDefault(".data/pglite")
  );
  const latency = yield* Config.Int("FAKE_LATENCY_MS").pipe(
    Config.withDefault(600)
  );
  const sampleNotes = yield* Config.Boolean("SAMPLE_NOTES").pipe(
    Config.withDefault(false)
  );
  const database = Database.layer({ dataDir });

  if (latency > 0) {
    yield* Effect.log(
      `Every request waits about ${latency}ms, so loading states are visible. Set FAKE_LATENCY_MS=0 to turn this off.`
    );
  }

  const delay = Random.nextIntBetween(
    Math.round(latency / 2),
    Math.round(latency * 1.5)
  ).pipe(Effect.flatMap((ms) => Effect.sleep(ms)));

  return HttpRouter.serve(ApiRoutes, {
    middleware: (request) =>
      latency > 0 ? Effect.andThen(delay, request) : request,
  }).pipe(
    Layer.provide(NotesRepo.layer),
    Layer.provide(
      sampleNotes
        ? Layer.effectDiscard(addSampleNotesIfEmpty).pipe(
            Layer.provideMerge(database)
          )
        : database
    ),
    Layer.provide(NodeHttpServer.layer(createServer, { port }))
  );
});

Layer.launch(Layer.unwrap(Server)).pipe(NodeRuntime.runMain);
