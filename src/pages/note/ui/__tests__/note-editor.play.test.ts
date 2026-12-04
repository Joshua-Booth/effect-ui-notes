import { assert, layer } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { TestClock } from "effect/testing";
import { Router } from "effect/ui";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { Locator, TestHost } from "effect/ui/testing";

import { Notes } from "#shared/api";

import { NoteEditor } from "../note-editor.ts";
import { editorAt, note, NoteEditorCases } from "./note-editor.cases.ts";

const body = HtmlLocator.role("textbox", { name: "Note" });
const status = Locator.and(HtmlLocator.role("status"), Locator.tag("p"));

layer(
  editorAt(Notes.layerMemory([note])).pipe(
    Layer.provideMerge(TestHost.layer())
  ),
  { buildPerTest: true }
)("NoteEditor", (it) => {
  it.effect("autosaves a second and a half after the last keystroke", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      const play = yield* HtmlPlay.make(NoteEditor, { note, deleting: false });

      yield* play.type(body, "Oat");
      yield* TestClock.adjust("1 second");
      yield* play.type(body, "Oat milk");
      yield* TestClock.adjust("1 second");
      assert.strictEqual((yield* notes.get(note.id)).version, 1);

      yield* TestClock.adjust("500 millis");
      yield* play.expect(status).toHaveText("All changes saved");
      const stored = yield* notes.get(note.id);
      assert.strictEqual(stored.body, "Oat milk");
      assert.strictEqual(stored.version, 2);
    })
  );

  it.effect(
    "finds out about someone else's save and keeps mine on request",
    () =>
      Effect.gen(function* () {
        const notes = yield* Notes;
        const play = yield* HtmlPlay.make(NoteEditor, {
          note,
          deleting: false,
        });

        yield* notes.save(note.id, {
          title: note.title,
          body: "Milk, eggs",
          tags: note.tags,
          version: 1,
        });

        yield* play.type(body, "Oat milk");
        yield* TestClock.adjust("1500 millis");
        yield* play
          .expect(
            Locator.text(
              "This note changed on another device or tab while you were editing."
            )
          )
          .toExist();

        yield* play.click(
          HtmlLocator.role("button", { name: "Keep my version" })
        );
        yield* play.expect(status).toHaveText("All changes saved");
        const stored = yield* notes.get(note.id);
        assert.strictEqual(stored.body, "Oat milk");
        assert.strictEqual(stored.version, 3);
      })
  );

  it.effect("saves a draft on the way out, then leaves", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      const router = yield* Router.Router;
      const play = yield* HtmlPlay.make(NoteEditor, { note, deleting: false });

      yield* play.type(body, "Oat milk");
      assert.strictEqual(yield* router.navigate("/"), "blocked");

      yield* play.expect(status).toHaveText("All changes saved");
      assert.strictEqual(router.location().url, "/");
      const stored = yield* notes.get(note.id);
      assert.strictEqual(stored.body, "Oat milk");
      assert.strictEqual(stored.version, 2);
    })
  );
});

const crashingSave = Layer.effect(
  Notes,
  Effect.gen(function* () {
    const notes = yield* Notes;
    return Notes.of({
      ...notes,
      save: () => Effect.die(new Error("Response body wasn't valid JSON")),
    });
  })
).pipe(Layer.provide(Notes.layerMemory([note])));

layer(editorAt(crashingSave).pipe(Layer.provideMerge(TestHost.layer())), {
  buildPerTest: true,
})("NoteEditor when a save crashes", (it) => {
  it.effect("ends the save, keeps the draft and offers to try again", () =>
    Effect.gen(function* () {
      const play = yield* HtmlPlay.make(NoteEditor, { note, deleting: false });

      yield* play.type(body, "Oat milk");
      yield* play.click(HtmlLocator.role("button", { name: "Save" }));

      yield* play.expect(status).toHaveText("Not saved");
      yield* play.expect(HtmlLocator.role("alert")).toExist();
      yield* play
        .expect(HtmlLocator.role("button", { name: "Try again" }))
        .toExist();
      yield* play.expect(body).toHaveValue("Oat milk");
    })
  );

  it.effect("asks before leaving, and leaves without saving on request", () =>
    Effect.gen(function* () {
      const router = yield* Router.Router;
      const play = yield* HtmlPlay.make(NoteEditor, { note, deleting: false });

      yield* play.type(body, "Oat milk");
      assert.strictEqual(yield* router.navigate("/"), "blocked");
      yield* play.expect(Locator.text("Your changes aren't saved.")).toExist();
      assert.strictEqual(router.location().url, "/notes/n1");

      yield* play.click(
        HtmlLocator.role("button", { name: "Leave without saving" })
      );
      yield* play.expect(body).toHaveValue("Oat milk");
      assert.strictEqual(router.location().url, "/");
    })
  );
});

layer(TestHost.layer())("NoteEditor cases", (it) => {
  it.effect("mount from their Model or messages", () =>
    Effect.gen(function* () {
      const conflict = yield* HtmlPlay.fromCase(NoteEditorCases.conflict);
      yield* conflict
        .expect(HtmlLocator.role("button", { name: "Keep my version" }))
        .toExist();

      const edited = yield* HtmlPlay.fromCase(NoteEditorCases.edited);
      yield* edited.expect(status).toHaveText("Unsaved changes");
    })
  );
});
