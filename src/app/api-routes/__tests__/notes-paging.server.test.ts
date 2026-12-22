import { assert, layer } from "@effect/vitest";
import { sql } from "drizzle-orm";
import { Effect, Layer } from "effect";
import { HttpServer } from "effect/http";
import { HttpApiTest } from "effect/http-api";

import { NotesApi, type NotesCursor, notesPageSize } from "#shared/api";
import { Database, NotesRepo } from "#shared/db";

import { ProblemDetails } from "../index.server.ts";
import { NotesHandlers } from "../notes.server.ts";
import { TagsHandlers } from "../tags.server.ts";

const Server = Layer.mergeAll(NotesHandlers, TagsHandlers).pipe(
  Layer.provideMerge(ProblemDetails),
  Layer.provide(NotesRepo.layer),
  Layer.provideMerge(Database.layer()),
  Layer.merge(HttpServer.layerServices)
);

const makeClient = HttpApiTest.groups(NotesApi, ["notes", "tags"]);

interface Row {
  readonly id: string;
  readonly pinned: boolean;
  readonly at: string;
}

const insert = Effect.fn(function* (tag: string, rows: ReadonlyArray<Row>) {
  const db = yield* Database;
  yield* Effect.forEach(rows, ({ id, pinned, at }) =>
    db.execute(
      sql`insert into notes (id, title, tags, pinned, updated_at)
        values (${id}, ${id}, array[${tag}], ${pinned}, ${at}::timestamptz)`
    )
  );
});

const pageAfter = Effect.fn(function* (tag: string, after?: NotesCursor) {
  const client = yield* makeClient;
  return yield* client.notes.list({ query: { tag, after } });
});

const everyPage = Effect.fn(function* (tag: string) {
  const pages: Array<ReadonlyArray<string>> = [];
  let after: NotesCursor | undefined;
  do {
    const { notes, next } = yield* pageAfter(tag, after);
    pages.push(notes.map((note) => note.id));
    after = next ?? undefined;
  } while (after !== undefined && pages.length < 5);
  return pages;
});

const numbered = (count: number, row: (index: number) => Omit<Row, "id">) =>
  Array.from({ length: count }, (_, index) => ({
    id: `n${String(index).padStart(4, "0")}`,
    ...row(index),
  }));

const withPrefix = (prefix: string, rows: ReadonlyArray<Row>) =>
  rows.map((row) => ({ ...row, id: `${prefix}-${row.id}` }));

const noon = "2026-12-01T12:00:00Z";

layer(Server, { timeout: "30 seconds" })("paging through notes", (it) => {
  it.effect("gives a list that fits on one page no next page", () =>
    Effect.gen(function* () {
      const rows = numbered(notesPageSize, () => ({ pinned: false, at: noon }));
      yield* insert("one-page", withPrefix("one", rows));
      const pages = yield* everyPage("one-page");
      assert.deepStrictEqual(
        pages.map((page) => page.length),
        [notesPageSize]
      );
    })
  );

  it.effect(
    "lists every note once, across ties in edit time and from pinned to others",
    () =>
      Effect.gen(function* () {
        const rows = withPrefix(
          "ties",
          numbered(250, (index) => ({ pinned: index < 120, at: noon }))
        );
        yield* insert("ties", rows);
        const pages = yield* everyPage("ties");
        assert.deepStrictEqual(
          pages.map((page) => page.length),
          [100, 100, 50]
        );
        assert.deepStrictEqual(
          pages.flat(),
          rows.map((row) => row.id)
        );
      })
  );

  it.effect("skips none edited within the same millisecond", () =>
    Effect.gen(function* () {
      const rows = withPrefix(
        "micro",
        numbered(150, (index) => ({
          pinned: false,
          at: `2026-12-01T12:00:00.123${String(index).padStart(3, "0")}Z`,
        }))
      );
      yield* insert("micro", rows);
      const listed = (yield* everyPage("micro")).flat();
      assert.deepStrictEqual(
        listed.toSorted(),
        rows.map((row) => row.id)
      );
    })
  );

  it.effect("carries on from the same place when notes change meanwhile", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const rows = withPrefix(
        "moving",
        numbered(150, () => ({ pinned: false, at: noon }))
      );
      yield* insert("moving", rows);
      const first = yield* pageAfter("moving");
      const last = first.notes.at(-1)!;

      yield* client.notes.delete({ params: { id: last.id } });
      yield* client.notes.delete({ params: { id: first.notes[0]!.id } });
      yield* insert("moving", [
        { id: "moving-new", pinned: false, at: "2026-12-02T12:00:00Z" },
      ]);

      const second = yield* pageAfter("moving", first.next!);
      assert.deepStrictEqual(
        second.notes.map((note) => note.id),
        rows.slice(100).map((row) => row.id)
      );
      assert.isNull(second.next);
    })
  );
});
