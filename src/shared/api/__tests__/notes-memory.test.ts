import { assert, describe, it } from "@effect/vitest";
import { DateTime, Effect } from "effect";
import { TestClock } from "effect/testing";

import { searchableNotes, searches } from "#shared/testing";

import { type Note, Notes, notesPageSize, summarize } from "../index.ts";

const seeded: Note = {
  id: "seeded",
  title: "Seeded",
  body: "",
  tags: ["home"],
  pinned: false,
  version: 4,
  updatedAt: DateTime.makeUnsafe("2026-01-01T00:00:00Z"),
};

const nine = Array.from({ length: 9 }, (_, index) => `full ${index}`);
const other: Note = { ...seeded, id: "other", tags: ["home", "zebra"] };
const full: Note = { ...seeded, id: "full", tags: [...nine, "home"] };
const hidden: Note = { ...seeded, id: "hidden" };
const sameTime = Array.from({ length: notesPageSize + 20 }, (_, index) => ({
  ...seeded,
  id: `same-${1000 + index}`,
}));

describe("Notes.layerMemory", () => {
  it.effect("saves tags the way the server stores them", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      const created = yield* notes.create("Tagged");
      assert.deepStrictEqual(created.tags, []);
      assert.isFalse(created.pinned);

      const saved = yield* notes.save(created.id, {
        title: "Tagged",
        body: "",
        tags: ["Work", " work ", "Side \t PROJECT"],
        version: created.version,
      });
      assert.deepStrictEqual(saved.tags, ["side project", "work"]);
    }).pipe(Effect.provide(Notes.layerMemory()))
  );

  it.effect("creates a note with the tags the server would store", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      const plain = yield* notes.create("Plain");
      assert.deepStrictEqual(plain.tags, []);

      const tagged = yield* notes.create("Tagged", [
        "Work",
        " work ",
        "Side \t PROJECT",
      ]);
      assert.deepStrictEqual(tagged.tags, ["side project", "work"]);
      assert.deepStrictEqual((yield* notes.get(tagged.id)).tags, tagged.tags);
    }).pipe(Effect.provide(Notes.layerMemory()))
  );

  it.effect("refuses to create with an 11th tag or a blank tag", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      const eleven = Array.from({ length: 11 }, (_, index) => `tag ${index}`);
      const tooMany = yield* notes.create("Too many", eleven).pipe(Effect.flip);
      assert.strictEqual(tooMany._tag, "ApiUnavailable");
      const blank = yield* notes.create("Blank", ["   "]).pipe(Effect.flip);
      assert.strictEqual(blank._tag, "ApiUnavailable");
      assert.deepStrictEqual((yield* notes.list()).notes, []);
    }).pipe(Effect.provide(Notes.layerMemory()))
  );

  it.effect("refuses a stale save, an 11th tag and a 33-character tag", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      const save = (tags: ReadonlyArray<string>, version: number) =>
        notes
          .save(seeded.id, { title: "Seeded", body: "", tags, version })
          .pipe(Effect.flip);

      const stale = yield* save(["away"], 3);
      assert.strictEqual(stale._tag, "NoteConflict");

      const eleven = Array.from({ length: 11 }, (_, index) => `tag ${index}`);
      assert.strictEqual((yield* save(eleven, 4))._tag, "ApiUnavailable");
      assert.strictEqual(
        (yield* save(["x".repeat(33)], 4))._tag,
        "ApiUnavailable"
      );

      const stored = yield* notes.get(seeded.id);
      assert.deepStrictEqual(stored.tags, ["home"]);
      assert.strictEqual(stored.version, 4);
    }).pipe(Effect.provide(Notes.layerMemory([seeded])))
  );

  it.effect(
    "lists pinned notes first, then the last written, even when the clock stands still",
    () =>
      Effect.gen(function* () {
        const notes = yield* Notes;
        yield* TestClock.setTime(DateTime.toEpochMillis(seeded.updatedAt));
        const first = yield* notes.create("First");
        const second = yield* notes.create("Second");
        yield* notes.save(first.id, {
          title: "First",
          body: "",
          tags: ["Home"],
          version: first.version,
        });
        yield* notes.setPinned(second.id, true);

        const { notes: all } = yield* notes.list();
        assert.deepStrictEqual(
          all.map((note) => note.id),
          [second.id, first.id, seeded.id]
        );

        const { notes: home } = yield* notes.list({ tag: " HOME " });
        assert.deepStrictEqual(
          home.map((note) => note.id),
          [first.id, seeded.id]
        );
      }).pipe(Effect.provide(Notes.layerMemory([seeded])))
  );

  it.effect("lists notes edited at the same time once each, page by page", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      const first = yield* notes.list();
      const second = yield* notes.list({ after: first.next! });
      assert.isNull(second.next);
      assert.deepStrictEqual(
        [...first.notes, ...second.notes].map((note) => note.id),
        sameTime.map((note) => note.id)
      );
    }).pipe(Effect.provide(Notes.layerMemory(sameTime)))
  );

  it.effect.each(Object.entries(searches))("finds “%s”", ([search, titles]) =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      const found = yield* notes.list({ search });
      assert.deepStrictEqual(
        found.notes.map((note) => note.title).toSorted(),
        titles
      );
    }).pipe(Effect.provide(Notes.layerMemory(searchableNotes)))
  );

  it.effect("pins without bumping version or updatedAt", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      yield* TestClock.adjust("1 hour");
      const pinned = yield* notes.setPinned(seeded.id, true);
      assert.isTrue(pinned.pinned);
      assert.strictEqual(pinned.version, seeded.version);
      assert.deepStrictEqual(pinned.updatedAt, seeded.updatedAt);

      const missing = yield* notes.setPinned("missing", true).pipe(Effect.flip);
      assert.strictEqual(missing._tag, "NoteNotFound");
    }).pipe(Effect.provide(Notes.layerMemory([seeded])))
  );

  it.effect("counts the notes that use each tag, sorted by name", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      const created = yield* notes.create("Errands");
      yield* notes.save(created.id, {
        title: "Errands",
        body: "",
        tags: ["home", "errands"],
        version: created.version,
      });

      assert.deepStrictEqual(yield* notes.listTags(), [
        { name: "errands", count: 1, color: null },
        { name: "home", count: 2, color: null },
      ]);
    }).pipe(Effect.provide(Notes.layerMemory([seeded])))
  );

  it.effect("hides a deleted note until it's restored, version and all", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      yield* notes.delete(seeded.id);

      const tag = (effect: Effect.Effect<unknown, { readonly _tag: string }>) =>
        effect.pipe(
          Effect.flip,
          Effect.map((error) => error._tag)
        );
      assert.strictEqual(yield* tag(notes.get(seeded.id)), "NoteNotFound");
      assert.strictEqual(yield* tag(notes.delete(seeded.id)), "NoteNotFound");
      assert.strictEqual(
        yield* tag(notes.setPinned(seeded.id, true)),
        "NoteNotFound"
      );
      assert.deepStrictEqual((yield* notes.list()).notes, []);
      assert.deepStrictEqual(yield* notes.listTags(), []);

      assert.deepStrictEqual(yield* notes.restore(seeded.id), seeded);
      assert.deepStrictEqual((yield* notes.list()).notes, [summarize(seeded)]);
      assert.deepStrictEqual(yield* notes.restore(seeded.id), seeded);
      assert.strictEqual(yield* tag(notes.restore("missing")), "NoteNotFound");
    }).pipe(Effect.provide(Notes.layerMemory([seeded])))
  );

  it.effect("makes one note when a create is sent twice with one id", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      const id = "0b6f7f0e-3c1d-4a52-9d7b-5f1f0f3f6a11";
      const first = yield* notes.create("Sent twice", [], id);
      assert.strictEqual(first.id, id);
      yield* notes.delete(id);
      assert.deepStrictEqual(yield* notes.create("Sent twice", [], id), first);
      assert.deepStrictEqual((yield* notes.list()).notes, [summarize(first)]);
      const bad = yield* notes.create("Bad id", [], "../1").pipe(Effect.flip);
      assert.strictEqual(bad._tag, "ApiUnavailable");
    }).pipe(Effect.provide(Notes.layerMemory()))
  );

  it.effect("deletes a tag from every note and puts it back on undo", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      yield* TestClock.setTime(DateTime.toEpochMillis(seeded.updatedAt));
      yield* notes.delete(hidden.id);

      yield* TestClock.adjust("1 hour");
      const { ids } = yield* notes.deleteTag(" Home ");
      assert.deepStrictEqual(ids, ["full", "hidden", "other", "seeded"]);
      const seededAfter = yield* notes.get(seeded.id);
      assert.deepStrictEqual(seededAfter.tags, []);
      assert.strictEqual(seededAfter.version, seeded.version + 1);
      assert.isTrue(
        DateTime.isGreaterThan(seededAfter.updatedAt, seeded.updatedAt)
      );
      const missing = yield* notes.deleteTag("home").pipe(Effect.flip);
      assert.strictEqual(missing._tag, "TagNotFound");

      const fullNow = yield* notes.get(full.id);
      yield* notes.save(full.id, {
        title: fullNow.title,
        body: "",
        tags: [...nine, "tenth"],
        version: fullNow.version,
      });
      yield* notes.restoreTag("home", ids);

      const otherAfter = yield* notes.get(other.id);
      assert.deepStrictEqual(otherAfter.tags, ["home", "zebra"]);
      assert.strictEqual(otherAfter.version, other.version + 2);
      assert.notInclude((yield* notes.get(full.id)).tags, "home");
      assert.deepStrictEqual((yield* notes.restore(hidden.id)).tags, ["home"]);
      assert.deepInclude(yield* notes.listTags(), {
        name: "home",
        count: 3,
        color: null,
      });
    }).pipe(Effect.provide(Notes.layerMemory([seeded, other, full, hidden])))
  );

  it.effect("sets, lowercases and clears a tag's colour", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      const stored = yield* notes.setTagColor(" Home ", "#1A2B3C");
      assert.deepStrictEqual(stored, { name: "home", color: "#1a2b3c" });
      assert.deepStrictEqual(yield* notes.listTags(), [
        { name: "home", count: 1, color: "#1a2b3c" },
      ]);

      const cleared = yield* notes.setTagColor("home", null);
      assert.deepStrictEqual(cleared, { name: "home", color: null });
      assert.deepStrictEqual(yield* notes.listTags(), [
        { name: "home", count: 1, color: null },
      ]);
    }).pipe(Effect.provide(Notes.layerMemory([seeded])))
  );

  it.effect("refuses a colour that isn't #rrggbb, and a blank tag", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      for (const color of ["red", "#abc", "#12345g", "1a2b3c", "#1a2b3c4d"]) {
        const error = yield* notes.setTagColor("home", color).pipe(Effect.flip);
        assert.strictEqual(error._tag, "ApiUnavailable", color);
      }
      const blank = yield* notes
        .setTagColor("   ", "#1a2b3c")
        .pipe(Effect.flip);
      assert.strictEqual(blank._tag, "ApiUnavailable");
      assert.deepStrictEqual(yield* notes.listTags(), [
        { name: "home", count: 1, color: "#2563eb" },
      ]);
    }).pipe(
      Effect.provide(
        Notes.layerMemory([seeded], { colors: { home: "#2563eb" } })
      )
    )
  );

  it.effect(
    "keeps a colour for a tag no note has, and through delete and undo",
    () =>
      Effect.gen(function* () {
        const notes = yield* Notes;
        yield* notes.setTagColor("later", "#16a34a");
        assert.deepStrictEqual(yield* notes.listTags(), [
          { name: "home", count: 1, color: null },
        ]);
        const created = yield* notes.create("Later", ["later"]);
        assert.deepInclude(yield* notes.listTags(), {
          name: "later",
          count: 1,
          color: "#16a34a",
        });

        const { ids } = yield* notes.deleteTag("later");
        yield* notes.restoreTag("later", ids);
        assert.deepStrictEqual(ids, [created.id]);
        assert.deepInclude(yield* notes.listTags(), {
          name: "later",
          count: 1,
          color: "#16a34a",
        });
      }).pipe(Effect.provide(Notes.layerMemory([seeded])))
  );
});
