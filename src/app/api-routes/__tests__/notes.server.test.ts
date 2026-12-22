import { assert, layer } from "@effect/vitest";
import { Effect, Layer } from "effect";
import {
  HttpClientRequest,
  HttpRouter,
  HttpServer,
  HttpServerRequest,
  HttpServerResponse,
} from "effect/http";
import { HttpApiBuilder, HttpApiTest } from "effect/http-api";
import { TestClock } from "effect/testing";

import { NotesApi, summarize } from "#shared/api";
import { Database, NotesRepo } from "#shared/db";

import { ProblemDetails } from "../index.server.ts";
import { NotesHandlers } from "../notes.server.ts";
import { TagsHandlers } from "../tags.server.ts";

const Server = Layer.mergeAll(NotesHandlers, TagsHandlers).pipe(
  Layer.provideMerge(ProblemDetails),
  Layer.provide(NotesRepo.layer),
  Layer.provide(Database.layer()),
  Layer.merge(HttpServer.layerServices)
);

const makeClient = HttpApiTest.groups(NotesApi, ["notes", "tags"]);

// The typed client refuses a bad payload before it's sent, so this sends one
// straight to the real routes to show the server refuses it too.
const sendRaw = (request: HttpClientRequest.HttpClientRequest) =>
  Effect.gen(function* () {
    const handle = yield* HttpRouter.toHttpEffect(
      HttpApiBuilder.layer(NotesApi)
    );
    const response = yield* handle.pipe(
      Effect.provideService(
        HttpServerRequest.HttpServerRequest,
        HttpServerRequest.fromClientRequest(request)
      )
    );
    return HttpServerResponse.toClientResponse(response, { request });
  }).pipe(Effect.scoped);

const putColor = (name: string, color: unknown) =>
  sendRaw(
    HttpClientRequest.put(
      `http://localhost/api/tags/${encodeURIComponent(name)}/color`
    ).pipe(HttpClientRequest.bodyJsonUnsafe({ color }))
  );

layer(Server, { timeout: "30 seconds" })("notes API", (it) => {
  it.effect("creates, lists and saves a note", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const created = yield* client.notes.create({
        payload: { title: "Groceries" },
      });
      assert.strictEqual(created.version, 1);
      assert.deepStrictEqual(created.tags, []);
      assert.isFalse(created.pinned);

      const saved = yield* client.notes.save({
        params: { id: created.id },
        payload: {
          title: "Groceries",
          body: "Oat milk",
          tags: [],
          version: created.version,
        },
      });
      assert.strictEqual(saved.version, 2);
      assert.strictEqual(saved.body, "Oat milk");

      const { notes: listed } = yield* client.notes.list({ query: {} });
      assert.deepInclude(listed, summarize(saved));
    })
  );

  it.effect("creates a note with its tags normalised, or none", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const plain = yield* client.notes.create({
        payload: { title: "No tags" },
      });
      assert.deepStrictEqual(plain.tags, []);

      const tagged = yield* client.notes.create({
        payload: {
          title: "Created tagged",
          tags: ["Work", " work ", "Side \t  PROJECT"],
        },
      });
      assert.deepStrictEqual(tagged.tags, ["side project", "work"]);
      assert.strictEqual(tagged.version, 1);
      const fetched = yield* client.notes.get({ params: { id: tagged.id } });
      assert.deepStrictEqual(fetched.tags, tagged.tags);
    })
  );

  it.effect(
    "makes one note when a create is sent twice with the same id, as it is now",
    () =>
      Effect.gen(function* () {
        const client = yield* makeClient;
        const id = "0b6f7f0e-3c1d-4a52-9d7b-5f1f0f3f6a11";
        const create = client.notes.create({
          payload: { id, title: "Sent twice" },
        });
        const first = yield* create;
        assert.strictEqual(first.id, id);
        const saved = yield* client.notes.save({
          params: { id },
          payload: { title: "Edited", body: "Kept", tags: [], version: 1 },
        });
        assert.deepStrictEqual(yield* create, saved);

        yield* client.notes.delete({ params: { id } });
        assert.deepStrictEqual(yield* create, saved);
        assert.deepStrictEqual(
          (yield* client.notes.list({ query: {} })).notes.filter(
            (note) => note.id === id
          ),
          [summarize(saved)]
        );
      })
  );

  it.effect("refuses to create with an id that isn't a UUID", () =>
    Effect.gen(function* () {
      const response = yield* sendRaw(
        HttpClientRequest.post("http://localhost/api/notes").pipe(
          HttpClientRequest.bodyJsonUnsafe({ id: "../1", title: "Bad id" })
        )
      );
      assert.strictEqual(response.status, 400);
    })
  );

  it.effect("refuses to create with an 11th tag or a blank tag", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const create = (tags: ReadonlyArray<string>) =>
        client.notes
          .create({ payload: { title: "Refused", tags } })
          .pipe(Effect.flip);
      const eleven = Array.from({ length: 11 }, (_, index) => `tag ${index}`);
      assert.strictEqual((yield* create(eleven))._tag, "SchemaError");
      assert.strictEqual((yield* create(["   "]))._tag, "SchemaError");
      assert.strictEqual((yield* create(["x".repeat(33)]))._tag, "SchemaError");

      const { notes: all } = yield* client.notes.list({ query: {} });
      assert.isFalse(all.some((note) => note.title === "Refused"));
    })
  );

  it.effect("fails with NoteNotFound for a missing note", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const error = yield* client.notes
        .get({ params: { id: "missing" } })
        .pipe(Effect.flip);
      assert.strictEqual(error._tag, "NoteNotFound");
    })
  );

  it.effect("refuses a stale save with the server's copy", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const created = yield* client.notes.create({
        payload: { title: "Shared" },
      });
      const draft = {
        title: "Shared",
        body: "first",
        tags: [],
        version: created.version,
      };
      yield* client.notes.save({ params: { id: created.id }, payload: draft });

      const error = yield* client.notes
        .save({
          params: { id: created.id },
          payload: { ...draft, body: "second" },
        })
        .pipe(Effect.flip);
      assert.strictEqual(error._tag, "NoteConflict");
      if (error._tag === "NoteConflict") {
        assert.strictEqual(error.current.body, "first");
        assert.strictEqual(error.current.version, 2);
      }
    })
  );

  it.effect("rejects a blank title before it reaches the database", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const error = yield* client.notes
        .create({ payload: { title: "   " } })
        .pipe(Effect.flip);
      assert.strictEqual(error._tag, "SchemaError");
    })
  );

  it.effect(
    "stores tags trimmed, single-spaced, lowercased, unique and sorted",
    () =>
      Effect.gen(function* () {
        const client = yield* makeClient;
        const created = yield* client.notes.create({
          payload: { title: "Tagged" },
        });
        const longest = "x".repeat(32);

        const saved = yield* client.notes.save({
          params: { id: created.id },
          payload: {
            title: "Tagged",
            body: "",
            tags: ["Work", " work ", "work", "Side \t  PROJECT", longest],
            version: created.version,
          },
        });
        assert.deepStrictEqual(saved.tags, ["side project", "work", longest]);

        const fetched = yield* client.notes.get({ params: { id: created.id } });
        assert.deepStrictEqual(fetched.tags, saved.tags);
      })
  );

  it.effect("counts the tag limit after normalising", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const created = yield* client.notes.create({
        payload: { title: "Ten tags" },
      });
      const ten = Array.from({ length: 10 }, (_, index) => `tag ${index}`);

      const saved = yield* client.notes.save({
        params: { id: created.id },
        payload: {
          title: "Ten tags",
          body: "",
          tags: [...ten, "TAG 0", "  tag   9 "],
          version: created.version,
        },
      });
      assert.deepStrictEqual(saved.tags, ten);
    })
  );

  it.effect("rejects an 11th tag, a 33-character tag and a blank tag", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const created = yield* client.notes.create({
        payload: { title: "Too many tags" },
      });
      const save = (tags: ReadonlyArray<string>) =>
        client.notes
          .save({
            params: { id: created.id },
            payload: {
              title: "Too many tags",
              body: "",
              tags,
              version: created.version,
            },
          })
          .pipe(Effect.flip);

      const eleven = Array.from({ length: 11 }, (_, index) => `tag ${index}`);
      assert.strictEqual((yield* save(eleven))._tag, "SchemaError");
      assert.strictEqual((yield* save(["x".repeat(33)]))._tag, "SchemaError");
      assert.strictEqual((yield* save(["   "]))._tag, "SchemaError");

      const stored = yield* client.notes.get({ params: { id: created.id } });
      assert.strictEqual(stored.version, 1);
      assert.deepStrictEqual(stored.tags, []);
    })
  );

  it.effect("refuses a stale save with tags and keeps the stored tags", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const created = yield* client.notes.create({
        payload: { title: "Tag race" },
      });
      const draft = {
        title: "Tag race",
        body: "",
        tags: ["Mine"],
        version: created.version,
      };
      yield* client.notes.save({ params: { id: created.id }, payload: draft });

      const error = yield* client.notes
        .save({
          params: { id: created.id },
          payload: { ...draft, tags: ["Theirs"] },
        })
        .pipe(Effect.flip);
      assert.strictEqual(error._tag, "NoteConflict");
      if (error._tag === "NoteConflict") {
        assert.deepStrictEqual(error.current.tags, ["mine"]);
        assert.strictEqual(error.current.version, 2);
      }

      const stored = yield* client.notes.get({ params: { id: created.id } });
      assert.deepStrictEqual(stored.tags, ["mine"]);
    })
  );

  it.effect("lists only the notes with a tag", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const tagged = yield* client.notes.create({
        payload: { title: "Filtered in" },
      });
      yield* client.notes.save({
        params: { id: tagged.id },
        payload: {
          title: "Filtered in",
          body: "",
          tags: ["filter-me", "other"],
          version: tagged.version,
        },
      });
      const untagged = yield* client.notes.create({
        payload: { title: "Filtered out" },
      });

      const { notes: listed } = yield* client.notes.list({
        query: { tag: "filter-me" },
      });
      assert.deepStrictEqual(
        listed.map((note) => note.id),
        [tagged.id]
      );

      const { notes: loose } = yield* client.notes.list({
        query: { tag: "  Filter-ME " },
      });
      assert.deepStrictEqual(
        loose.map((note) => note.id),
        [tagged.id]
      );

      const { notes: all } = yield* client.notes.list({ query: {} });
      assert.isTrue(all.some((note) => note.id === untagged.id));
    })
  );

  it.effect("lists pinned notes first, then the most recently updated", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const write = Effect.fnUntraced(function* (title: string) {
        yield* TestClock.adjust("1 minute");
        const created = yield* client.notes.create({ payload: { title } });
        return yield* client.notes.save({
          params: { id: created.id },
          payload: {
            title,
            body: "",
            tags: ["list-order"],
            version: created.version,
          },
        });
      });
      const oldest = yield* write("Oldest");
      const middle = yield* write("Middle");
      const newest = yield* write("Newest");

      yield* client.notes.setPinned({
        params: { id: oldest.id },
        payload: { pinned: true },
      });

      const { notes: listed } = yield* client.notes.list({
        query: { tag: "list-order" },
      });
      assert.deepStrictEqual(
        listed.map((note) => note.title),
        ["Oldest", "Newest", "Middle"]
      );
      assert.deepStrictEqual(
        listed.map((note) => note.id),
        [oldest.id, newest.id, middle.id]
      );
    })
  );

  it.effect("pins and unpins without changing version or updatedAt", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const created = yield* client.notes.create({
        payload: { title: "Pin me" },
      });
      const draft = {
        title: "Pin me",
        body: "",
        tags: ["pinned"],
        version: created.version,
      };
      const saved = yield* client.notes.save({
        params: { id: created.id },
        payload: draft,
      });

      yield* TestClock.adjust("1 minute");
      const pinned = yield* client.notes.setPinned({
        params: { id: created.id },
        payload: { pinned: true },
      });
      assert.isTrue(pinned.pinned);
      assert.strictEqual(pinned.version, saved.version);
      assert.deepStrictEqual(pinned.updatedAt, saved.updatedAt);
      assert.deepStrictEqual(pinned.tags, saved.tags);

      const unpinned = yield* client.notes.setPinned({
        params: { id: created.id },
        payload: { pinned: false },
      });
      assert.isFalse(unpinned.pinned);
      assert.strictEqual(unpinned.version, saved.version);

      const next = yield* client.notes.save({
        params: { id: created.id },
        payload: { ...draft, body: "Still my turn", version: saved.version },
      });
      assert.strictEqual(next.version, saved.version + 1);
    })
  );

  it.effect("fails to pin a missing note with NoteNotFound", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const error = yield* client.notes
        .setPinned({ params: { id: "missing" }, payload: { pinned: true } })
        .pipe(Effect.flip);
      assert.strictEqual(error._tag, "NoteNotFound");
    })
  );

  it.effect("counts the notes that use each tag, sorted by name", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const tag = Effect.fnUntraced(function* (tags: ReadonlyArray<string>) {
        const created = yield* client.notes.create({
          payload: { title: "Counted" },
        });
        yield* client.notes.save({
          params: { id: created.id },
          payload: { title: "Counted", body: "", tags, version: 1 },
        });
      });
      yield* tag(["count-b", "count-a"]);
      yield* tag(["Count-A"]);
      yield* tag(["count-c", "count-a"]);

      const summary = yield* client.tags.list();
      assert.deepStrictEqual(
        summary.filter(({ name }) => name.startsWith("count-")),
        [
          { name: "count-a", count: 3, color: null },
          { name: "count-b", count: 1, color: null },
          { name: "count-c", count: 1, color: null },
        ]
      );
      const names = summary.map(({ name }) => name);
      assert.deepStrictEqual(names, [...names].sort());
    })
  );

  it.effect("treats a deleted note as missing everywhere", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const created = yield* client.notes.create({
        payload: { title: "Soft deleted" },
      });
      const draft = {
        title: "Soft deleted",
        body: "",
        tags: ["soft-delete"],
        version: created.version,
      };
      const saved = yield* client.notes.save({
        params: { id: created.id },
        payload: draft,
      });

      yield* client.notes.delete({ params: { id: created.id } });

      const missing = (
        effect: Effect.Effect<unknown, { readonly _tag: string }>
      ) =>
        effect.pipe(
          Effect.flip,
          Effect.map((error) => error._tag)
        );
      const id = { id: created.id };
      assert.strictEqual(
        yield* missing(client.notes.get({ params: id })),
        "NoteNotFound"
      );
      assert.strictEqual(
        yield* missing(
          client.notes.save({
            params: id,
            payload: { ...draft, version: saved.version },
          })
        ),
        "NoteNotFound"
      );
      assert.strictEqual(
        yield* missing(
          client.notes.setPinned({ params: id, payload: { pinned: true } })
        ),
        "NoteNotFound"
      );
      assert.strictEqual(
        yield* missing(client.notes.delete({ params: id })),
        "NoteNotFound"
      );

      const { notes: all } = yield* client.notes.list({ query: {} });
      assert.isFalse(all.some((note) => note.id === created.id));
      const { notes: tagged } = yield* client.notes.list({
        query: { tag: "soft-delete" },
      });
      assert.deepStrictEqual(tagged, []);
      const tags = yield* client.tags.list();
      assert.isFalse(tags.some(({ name }) => name === "soft-delete"));
    })
  );

  it.effect("restores a deleted note with the version it had", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const created = yield* client.notes.create({
        payload: { title: "Restore me" },
      });
      const draft = {
        title: "Restore me",
        body: "Kept",
        tags: ["restore-me"],
        version: created.version,
      };
      const saved = yield* client.notes.save({
        params: { id: created.id },
        payload: draft,
      });
      yield* client.notes.delete({ params: { id: created.id } });

      yield* TestClock.adjust("1 minute");
      const restored = yield* client.notes.restore({
        params: { id: created.id },
      });
      assert.deepStrictEqual(restored, saved);
      assert.deepStrictEqual(
        yield* client.notes.get({ params: { id: created.id } }),
        saved
      );
      const tags = yield* client.tags.list();
      assert.deepInclude(tags, { name: "restore-me", count: 1, color: null });

      const again = yield* client.notes.restore({
        params: { id: created.id },
      });
      assert.deepStrictEqual(again, saved);

      const next = yield* client.notes.save({
        params: { id: created.id },
        payload: { ...draft, body: "Edited elsewhere", version: saved.version },
      });
      assert.strictEqual(next.version, saved.version + 1);
    })
  );

  it.effect("fails to restore a note that never existed", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const error = yield* client.notes
        .restore({ params: { id: "missing" } })
        .pipe(Effect.flip);
      assert.strictEqual(error._tag, "NoteNotFound");
    })
  );

  it.effect(
    "deletes a tag from every note, deleted ones too, bumping version and updatedAt",
    () =>
      Effect.gen(function* () {
        const client = yield* makeClient;
        const tagged = Effect.fnUntraced(function* (
          title: string,
          tags: ReadonlyArray<string>
        ) {
          const created = yield* client.notes.create({ payload: { title } });
          return yield* client.notes.save({
            params: { id: created.id },
            payload: { title, body: "", tags, version: created.version },
          });
        });
        const first = yield* tagged("First", ["drop-me", "keep-me"]);
        const second = yield* tagged("Second", ["drop-me"]);
        const other = yield* tagged("Other", ["keep-me"]);
        const deleted = yield* tagged("Deleted", ["drop-me"]);
        yield* client.notes.delete({ params: { id: deleted.id } });

        yield* TestClock.adjust("1 minute");
        const result = yield* client.tags.delete({
          params: { name: "  Drop-ME " },
        });
        assert.deepStrictEqual(
          result.ids,
          [first.id, second.id, deleted.id].sort()
        );

        const after = (id: string) => client.notes.get({ params: { id } });
        const firstAfter = yield* after(first.id);
        assert.deepStrictEqual(firstAfter.tags, ["keep-me"]);
        assert.strictEqual(firstAfter.version, first.version + 1);
        assert.isTrue(
          firstAfter.updatedAt.epochMilliseconds >
            first.updatedAt.epochMilliseconds
        );
        const secondAfter = yield* after(second.id);
        assert.deepStrictEqual(secondAfter.tags, []);
        assert.strictEqual(secondAfter.version, second.version + 1);
        assert.deepStrictEqual(yield* after(other.id), other);

        const restored = yield* client.notes.restore({
          params: { id: deleted.id },
        });
        assert.deepStrictEqual(restored.tags, []);
        assert.strictEqual(restored.version, deleted.version + 1);

        const tags = yield* client.tags.list();
        assert.notInclude(
          tags.map((tag) => tag.name),
          "drop-me"
        );
      })
  );

  it.effect("fails with TagNotFound when no note has the tag", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const created = yield* client.notes.create({
        payload: { title: "Only deleted", tags: ["ghost-tag"] },
      });
      yield* client.notes.delete({ params: { id: created.id } });
      const ghost = { params: { name: "ghost-tag" } };
      assert.deepStrictEqual((yield* client.tags.notes(ghost)).ids, [
        created.id,
      ]);
      assert.deepStrictEqual((yield* client.tags.delete(ghost)).ids, [
        created.id,
      ]);
      const error = yield* client.tags.delete(ghost).pipe(Effect.flip);
      assert.strictEqual(error._tag, "TagNotFound");
      const none = yield* client.tags
        .delete({ params: { name: "never-used" } })
        .pipe(Effect.flip);
      assert.strictEqual(none._tag, "TagNotFound");
      assert.deepStrictEqual((yield* client.tags.notes(ghost)).ids, []);
    })
  );

  it.effect("puts a deleted tag back on the notes that can take it", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const tagged = Effect.fnUntraced(function* (
        title: string,
        tags: ReadonlyArray<string>
      ) {
        const created = yield* client.notes.create({ payload: { title } });
        return yield* client.notes.save({
          params: { id: created.id },
          payload: { title, body: "", tags, version: created.version },
        });
      });
      const nine = Array.from({ length: 9 }, (_, index) => `full ${index}`);
      const plain = yield* tagged("Plain", ["undo-me", "zebra"]);
      const retagged = yield* tagged("Retagged", ["undo-me"]);
      const gone = yield* tagged("Gone", ["undo-me"]);
      const full = yield* tagged("Full", [...nine, "undo-me"]);

      const { ids } = yield* client.tags.delete({
        params: { name: "undo-me" },
      });
      const get = (id: string) => client.notes.get({ params: { id } });

      const retaggedNow = yield* get(retagged.id);
      const retaggedAgain = yield* client.notes.save({
        params: { id: retagged.id },
        payload: {
          title: "Retagged",
          body: "",
          tags: ["undo-me"],
          version: retaggedNow.version,
        },
      });
      yield* client.notes.delete({ params: { id: gone.id } });
      const fullNow = yield* get(full.id);
      const fullAgain = yield* client.notes.save({
        params: { id: full.id },
        payload: {
          title: "Full",
          body: "",
          tags: [...nine, "tenth"],
          version: fullNow.version,
        },
      });
      const plainNow = yield* get(plain.id);

      yield* TestClock.adjust("1 minute");
      yield* client.tags.restore({
        params: { name: "undo-me" },
        payload: { ids: [...ids, "missing"] },
      });

      const plainAfter = yield* get(plain.id);
      assert.deepStrictEqual(plainAfter.tags, ["undo-me", "zebra"]);
      assert.strictEqual(plainAfter.version, plainNow.version + 1);
      assert.isTrue(
        plainAfter.updatedAt.epochMilliseconds >
          plainNow.updatedAt.epochMilliseconds
      );
      assert.deepStrictEqual(yield* get(retagged.id), retaggedAgain);
      assert.deepStrictEqual(yield* get(full.id), fullAgain);
      const goneAfter = yield* client.notes.restore({
        params: { id: gone.id },
      });
      assert.deepStrictEqual(goneAfter.tags, ["undo-me"]);
    })
  );

  it.effect(
    "gives a note its tag back whichever order the two deletes are undone in",
    () =>
      Effect.gen(function* () {
        const client = yield* makeClient;
        const { id } = yield* client.notes.create({
          payload: { title: "Both deleted", tags: ["both"] },
        });
        const note = { params: { id } };
        const deleteTag = client.tags.delete({ params: { name: "both" } });
        const undoTag = client.tags.restore({
          params: { name: "both" },
          payload: { ids: [id] },
        });
        const deleteNote = client.notes.delete(note);
        const undoNote = client.notes.restore(note);
        const orders = [
          [deleteTag, deleteNote, undoTag, undoNote],
          [deleteTag, deleteNote, undoNote, undoTag],
          [deleteNote, deleteTag, undoTag, undoNote],
          [deleteNote, deleteTag, undoNote, undoTag],
        ];
        for (const order of orders) {
          yield* Effect.all(order);
          assert.deepStrictEqual((yield* client.notes.get(note)).tags, [
            "both",
          ]);
        }
      })
  );

  it.effect("sets a tag's colour, lowercased, and lists it with the tag", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      yield* client.notes.create({
        payload: { title: "Coloured", tags: ["colour-me"] },
      });

      const stored = yield* client.tags.setColor({
        params: { name: "  Colour-ME " },
        payload: { color: "#1A2B3C" },
      });
      assert.deepStrictEqual(stored, { name: "colour-me", color: "#1a2b3c" });

      const tags = yield* client.tags.list();
      assert.deepInclude(tags, {
        name: "colour-me",
        count: 1,
        color: "#1a2b3c",
      });

      const again = yield* client.tags.setColor({
        params: { name: "colour-me" },
        payload: { color: "#ffffff" },
      });
      assert.strictEqual(again.color, "#ffffff");
    })
  );

  it.effect("clears a tag's colour", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      yield* client.notes.create({
        payload: { title: "Cleared", tags: ["clear-me"] },
      });
      yield* client.tags.setColor({
        params: { name: "clear-me" },
        payload: { color: "#16a34a" },
      });

      const cleared = yield* client.tags.setColor({
        params: { name: "clear-me" },
        payload: { color: null },
      });
      assert.deepStrictEqual(cleared, { name: "clear-me", color: null });
      const tags = yield* client.tags.list();
      assert.deepInclude(tags, { name: "clear-me", count: 1, color: null });
    })
  );

  it.effect("refuses a colour that isn't #rrggbb with a 400 problem", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      yield* client.notes.create({
        payload: { title: "Badly coloured", tags: ["bad-colour"] },
      });
      yield* client.tags.setColor({
        params: { name: "bad-colour" },
        payload: { color: "#2563eb" },
      });

      for (const color of ["red", "#abc", "#12345g", "1a2b3c", "", 255]) {
        const response = yield* putColor("bad-colour", color);
        assert.strictEqual(response.status, 400, String(color));
      }
      assert.strictEqual((yield* putColor("   ", "#2563eb")).status, 400);
      assert.strictEqual(
        (yield* putColor("x".repeat(33), "#2563eb")).status,
        400
      );

      const typed = yield* client.tags
        .setColor({ params: { name: "bad-colour" }, payload: { color: "red" } })
        .pipe(Effect.flip);
      assert.strictEqual(typed._tag, "SchemaError");

      const tags = yield* client.tags.list();
      assert.deepInclude(tags, {
        name: "bad-colour",
        count: 1,
        color: "#2563eb",
      });
    })
  );

  it.effect("accepts a raw uppercase colour and stores it lowercased", () =>
    Effect.gen(function* () {
      const client = yield* makeClient;
      const response = yield* putColor("Raw Colour", "#ABCDEF");
      assert.strictEqual(response.status, 200);
      assert.deepStrictEqual(yield* response.json, {
        name: "raw colour",
        color: "#abcdef",
      });
      yield* client.notes.create({
        payload: { title: "Raw", tags: ["raw colour"] },
      });
      const tags = yield* client.tags.list();
      assert.deepInclude(tags, {
        name: "raw colour",
        count: 1,
        color: "#abcdef",
      });
    })
  );

  it.effect(
    "keeps a colour for a tag no note has, and through delete and undo",
    () =>
      Effect.gen(function* () {
        const client = yield* makeClient;
        yield* client.tags.setColor({
          params: { name: "kept-colour" },
          payload: { color: "#9333ea" },
        });
        const before = yield* client.tags.list();
        assert.isFalse(before.some(({ name }) => name === "kept-colour"));

        const note = yield* client.notes.create({
          payload: { title: "Kept", tags: ["kept-colour"] },
        });
        assert.deepInclude(yield* client.tags.list(), {
          name: "kept-colour",
          count: 1,
          color: "#9333ea",
        });

        const { ids } = yield* client.tags.delete({
          params: { name: "kept-colour" },
        });
        assert.deepStrictEqual(ids, [note.id]);
        yield* client.tags.restore({
          params: { name: "kept-colour" },
          payload: { ids },
        });
        assert.deepInclude(yield* client.tags.list(), {
          name: "kept-colour",
          count: 1,
          color: "#9333ea",
        });
      })
  );
});
