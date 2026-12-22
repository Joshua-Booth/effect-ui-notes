import { assert, layer } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { HttpServer } from "effect/http";
import { HttpApiTest } from "effect/http-api";

import { NotesApi, notesPageSize } from "#shared/api";
import { Database, NotesRepo } from "#shared/db";
import { searchableNotes, searches } from "#shared/testing";

import { ProblemDetails } from "../index.server.ts";
import { NotesHandlers } from "../notes.server.ts";

const Server = NotesHandlers.pipe(
  Layer.provideMerge(ProblemDetails),
  Layer.provide(NotesRepo.layer),
  Layer.provideMerge(Database.layer()),
  Layer.merge(HttpServer.layerServices)
);

const makeClient = HttpApiTest.groups(NotesApi, ["notes"]);

const add = Effect.fn(function* (
  title: string,
  tags: ReadonlyArray<string>,
  body = ""
) {
  const client = yield* makeClient;
  const { id, version } = yield* client.notes.create({
    payload: { title, tags },
  });
  yield* client.notes.save({
    params: { id },
    payload: { title, body, tags, version },
  });
  return id;
});

layer(Server, { timeout: "30 seconds" })("searching notes", (it) => {
  it.effect("finds what the in-memory server finds", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      for (const { title, tags, body } of searchableNotes) {
        yield* add(title, tags, body);
      }
      for (const [search, titles] of Object.entries(searches)) {
        const { notes } = yield* client.notes.list({ query: { search } });
        assert.deepStrictEqual(
          notes.map((note) => note.title).toSorted(),
          titles,
          `“${search}”`
        );
      }
    })
  );

  it.effect("searches within a tag, page by page, without deleted notes", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const deleted = yield* add("Fern 0", ["plants"]);
      yield* client.notes.delete({ params: { id: deleted } });
      yield* add("Fern elsewhere", ["garden"]);
      yield* add("Moss", ["plants"]);
      const ferns = Array.from(
        { length: notesPageSize + 1 },
        (_, index) => `Fern ${index + 1}`
      );
      for (const title of ferns) yield* add(title, ["plants"]);

      const query = { tag: "plants", search: "fern" };
      const first = yield* client.notes.list({ query });
      const second = yield* client.notes.list({
        query: { ...query, after: first.next! },
      });
      assert.sameMembers(
        [...first.notes, ...second.notes].map((note) => note.title),
        ferns
      );
      assert.isNull(second.next);
    })
  );
});
