import { assert, layer } from "@effect/vitest";
import { Effect, Layer, Result } from "effect";
import { HttpServer } from "effect/http";
import { HttpApiTest } from "effect/http-api";

import { NotesApi } from "#shared/api";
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

const together = <A, E>(effects: ReadonlyArray<Effect.Effect<A, E>>) =>
  Effect.forEach(effects, (effect) => Effect.result(effect), {
    concurrency: "unbounded",
  });

const successes = <A, E>(results: ReadonlyArray<Result.Result<A, E>>) =>
  results.filter(Result.isSuccess).map((result) => result.success);

const failureTags = <A, E extends { readonly _tag: string }>(
  results: ReadonlyArray<Result.Result<A, E>>
) => results.filter(Result.isFailure).map((result) => result.failure._tag);

layer(Server, { timeout: "30 seconds" })(
  "notes API under concurrency",
  (it) => {
    it.effect(
      "lets exactly one of two saves from the same version win, and tells the other who did",
      () =>
        Effect.gen(function* () {
          const client = yield* makeClient;
          const created = yield* client.notes.create({
            payload: { title: "Race two saves" },
          });
          const save = (body: string) =>
            client.notes.save({
              params: { id: created.id },
              payload: { title: "Race two saves", body, tags: [], version: 1 },
            });

          const results = yield* Effect.all(
            [Effect.result(save("mine")), Effect.result(save("theirs"))],
            { concurrency: "unbounded" }
          );

          const won = successes(results);
          assert.lengthOf(won, 1);
          assert.deepStrictEqual(failureTags(results), ["NoteConflict"]);
          const lost = results.find(Result.isFailure)!.failure;
          assert.strictEqual(lost._tag, "NoteConflict");
          if (lost._tag === "NoteConflict") {
            assert.deepStrictEqual(lost.current, won[0]);
          }
          const stored = yield* client.notes.get({
            params: { id: created.id },
          });
          assert.strictEqual(stored.version, 2);
          assert.strictEqual(stored.body, won[0]!.body);
        })
    );

    it.effect("lets one of ten saves from the same version win", () =>
      Effect.gen(function* () {
        const client = yield* makeClient;
        const created = yield* client.notes.create({
          payload: { title: "Race ten saves" },
        });
        const saves = Array.from({ length: 10 }, (_, index) =>
          client.notes.save({
            params: { id: created.id },
            payload: {
              title: "Race ten saves",
              body: `edit ${index}`,
              tags: [],
              version: 1,
            },
          })
        );

        const results = yield* together(saves);

        assert.lengthOf(successes(results), 1);
        assert.deepStrictEqual(
          failureTags(results),
          Array.from({ length: 9 }, () => "NoteConflict")
        );
        const stored = yield* client.notes.get({ params: { id: created.id } });
        assert.strictEqual(stored.version, 2);
      })
    );

    it.effect("keeps both a pin and a save that arrive together", () =>
      Effect.gen(function* () {
        const client = yield* makeClient;
        const created = yield* client.notes.create({
          payload: { title: "Pin while saving" },
        });

        const [saved, pinned] = yield* Effect.all(
          [
            client.notes.save({
              params: { id: created.id },
              payload: {
                title: "Pin while saving",
                body: "typed",
                tags: ["race-pin"],
                version: 1,
              },
            }),
            client.notes.setPinned({
              params: { id: created.id },
              payload: { pinned: true },
            }),
          ],
          { concurrency: "unbounded" }
        );

        assert.strictEqual(saved.version, 2);
        assert.isTrue(pinned.pinned);
        const stored = yield* client.notes.get({ params: { id: created.id } });
        assert.isTrue(stored.pinned);
        assert.strictEqual(stored.body, "typed");
        assert.deepStrictEqual(stored.tags, ["race-pin"]);
        assert.strictEqual(stored.version, 2);
      })
    );

    it.effect(
      "ends deleted when a delete and a save arrive together, and the save never conflicts",
      () =>
        Effect.gen(function* () {
          const client = yield* makeClient;
          const created = yield* client.notes.create({
            payload: { title: "Delete while saving" },
          });

          const [saved, deleted] = yield* Effect.all(
            [
              Effect.result(
                client.notes.save({
                  params: { id: created.id },
                  payload: {
                    title: "Delete while saving",
                    body: "typed",
                    tags: [],
                    version: 1,
                  },
                })
              ),
              Effect.result(
                client.notes.delete({ params: { id: created.id } })
              ),
            ],
            { concurrency: "unbounded" }
          );

          assert.isTrue(Result.isSuccess(deleted));
          assert.notInclude(failureTags([saved]), "NoteConflict");
          const gone = yield* client.notes
            .get({ params: { id: created.id } })
            .pipe(Effect.flip);
          assert.strictEqual(gone._tag, "NoteNotFound");

          const restored = yield* client.notes.restore({
            params: { id: created.id },
          });
          assert.strictEqual(
            restored.body,
            Result.isSuccess(saved) ? "typed" : ""
          );
          assert.strictEqual(restored.version, Result.isSuccess(saved) ? 2 : 1);
        })
    );

    it.effect(
      "a save racing an Undo succeeds, or conflicts only with a newer copy",
      () =>
        Effect.gen(function* () {
          const client = yield* makeClient;
          const created = yield* client.notes.create({
            payload: { title: "Restore while saving" },
          });
          yield* client.notes.delete({ params: { id: created.id } });

          const [saved, restored] = yield* Effect.all(
            [
              Effect.result(
                client.notes.save({
                  params: { id: created.id },
                  payload: {
                    title: "Restore while saving",
                    body: "typed",
                    tags: [],
                    version: 1,
                  },
                })
              ),
              Effect.result(
                client.notes.restore({ params: { id: created.id } })
              ),
            ],
            { concurrency: "unbounded" }
          );

          assert.isTrue(Result.isSuccess(restored));
          if (
            Result.isFailure(saved) &&
            saved.failure._tag === "NoteConflict"
          ) {
            assert.isAbove(saved.failure.current.version, 1);
          }
          const stored = yield* client.notes.get({
            params: { id: created.id },
          });
          assert.strictEqual(
            stored.body,
            Result.isSuccess(saved) ? "typed" : ""
          );
          assert.strictEqual(stored.version, Result.isSuccess(saved) ? 2 : 1);
        })
    );

    it.effect(
      "tells a save that arrives just after a delete that the note is gone",
      () =>
        Effect.gen(function* () {
          const client = yield* makeClient;
          const created = yield* client.notes.create({
            payload: { title: "Save after delete" },
          });

          const [deleted, saved] = yield* Effect.all(
            [
              Effect.result(
                client.notes.delete({ params: { id: created.id } })
              ),
              Effect.result(
                client.notes.save({
                  params: { id: created.id },
                  payload: {
                    title: "Save after delete",
                    body: "typed",
                    tags: [],
                    version: 1,
                  },
                })
              ),
            ],
            { concurrency: "unbounded" }
          );

          assert.isTrue(Result.isSuccess(deleted));
          assert.deepStrictEqual(failureTags([saved]), ["NoteNotFound"]);
        })
    );

    it.effect("deletes a note once when two deletes arrive together", () =>
      Effect.gen(function* () {
        const client = yield* makeClient;
        const created = yield* client.notes.create({
          payload: { title: "Double delete" },
        });

        const results = yield* together([
          client.notes.delete({ params: { id: created.id } }),
          client.notes.delete({ params: { id: created.id } }),
        ]);

        assert.lengthOf(successes(results), 1);
        assert.deepStrictEqual(failureTags(results), ["NoteNotFound"]);
        const restored = yield* client.notes.restore({
          params: { id: created.id },
        });
        assert.strictEqual(restored.version, 1);
      })
    );

    it.effect(
      "puts a tag back once, with one version bump, when Undo arrives twice",
      () =>
        Effect.gen(function* () {
          const client = yield* makeClient;
          const created = yield* client.notes.create({
            payload: { title: "Double undo tag", tags: ["race-undo"] },
          });
          const { ids } = yield* client.tags.delete({
            params: { name: "race-undo" },
          });
          const afterDelete = yield* client.notes.get({
            params: { id: created.id },
          });

          const results = yield* together([
            client.tags.restore({
              params: { name: "race-undo" },
              payload: { ids },
            }),
            client.tags.restore({
              params: { name: "race-undo" },
              payload: { ids },
            }),
          ]);

          assert.lengthOf(successes(results), 2);
          const stored = yield* client.notes.get({
            params: { id: created.id },
          });
          assert.deepStrictEqual(stored.tags, ["race-undo"]);
          assert.strictEqual(stored.version, afterDelete.version + 1);
        })
    );

    it.effect(
      "deletes a tag once when two deletes arrive together, and the second finds nothing",
      () =>
        Effect.gen(function* () {
          const client = yield* makeClient;
          const created = yield* client.notes.create({
            payload: { title: "Double delete tag", tags: ["race-drop"] },
          });

          const results = yield* together([
            client.tags.delete({ params: { name: "race-drop" } }),
            client.tags.delete({ params: { name: "race-drop" } }),
          ]);

          assert.deepStrictEqual(
            successes(results).map(({ ids }) => ids),
            [[created.id]]
          );
          assert.deepStrictEqual(failureTags(results), ["TagNotFound"]);
          const stored = yield* client.notes.get({
            params: { id: created.id },
          });
          assert.strictEqual(stored.version, 2);
        })
    );

    it.effect(
      "never loses or double-counts a save when saves, pins, deletes and restores interleave",
      () =>
        Effect.gen(function* () {
          const client = yield* makeClient;
          const created = yield* client.notes.create({
            payload: { title: "Interleaved" },
          });
          const id = created.id;
          const save = (version: number, body: string) =>
            client.notes.save({
              params: { id },
              payload: { title: "Interleaved", body, tags: [], version },
            });

          const versions: Array<number> = [created.version];
          let landed = 0;
          for (let round = 1; round <= 5; round += 1) {
            const results = yield* together([
              save(versions.at(-1)!, `round ${round} a`),
              save(versions.at(-1)!, `round ${round} b`),
              client.notes.setPinned({
                params: { id },
                payload: { pinned: round % 2 === 0 },
              }),
              client.notes.delete({ params: { id } }),
              client.notes.restore({ params: { id } }),
            ]);
            landed += successes(results.slice(0, 2)).length;
            yield* client.notes.restore({ params: { id } });
            versions.push(
              (yield* client.notes.get({ params: { id } })).version
            );
          }

          assert.strictEqual(versions.at(-1), created.version + landed);
          assert.deepStrictEqual(
            versions,
            [...versions].sort((a, b) => a - b)
          );
        })
    );
  }
);
