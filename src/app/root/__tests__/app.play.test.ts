import { assert, layer } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { TestClock } from "effect/testing";
import { Router } from "effect/ui";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { Locator, TestHost } from "effect/ui/testing";

import { Notes } from "#shared/api";
import { atUrl, sampleNotes, transitionsFor } from "#shared/testing";

import { App, appProps } from "../app.ts";
import { memoryStorage } from "./memory-storage.ts";

const toast = HtmlLocator.role("dialog", { name: "Deleted “Groceries”." });
const undo = HtmlLocator.role("button", { name: "Undo" });
const groceriesLink = HtmlLocator.role("link", { name: /^Groceries/ });

const appAt = (url: string) =>
  Layer.merge(atUrl(url, Notes.layerMemory(sampleNotes)), memoryStorage).pipe(
    Layer.provideMerge(TestHost.layer())
  );

layer(appAt("/"), { buildPerTest: true })("App sidebar", (it) => {
  it.effect("remembers a hidden sidebar for the next visit", () =>
    Effect.gen(function* () {
      const toggle = HtmlLocator.role("button", { name: "Sidebar" });
      const play = yield* HtmlPlay.make(App, appProps);
      yield* play.expect(toggle).toHaveAttribute("aria-expanded", "true");

      yield* play.click(toggle);
      yield* play.expect(toggle).toHaveAttribute("aria-expanded", "false");
      yield* TestHost.settle;
      assert.isFalse((yield* appProps).sidebarOpen);
    })
  );
});

layer(appAt("/notes/groceries?tag=shopping"), { buildPerTest: true })(
  "App deleting a note",
  (it) => {
    it.effect("deletes, goes back to the list and undoes from the toast", () =>
      Effect.gen(function* () {
        const notes = yield* Notes;
        const router = yield* Router.Router;
        const play = yield* HtmlPlay.make(App, appProps);

        yield* play.click(
          HtmlLocator.role("button", { name: "Delete Groceries" })
        );
        assert.strictEqual(router.location().url, "/?tag=shopping");
        yield* play.expect(toast).toExist();
        yield* play.expect(groceriesLink).toBeAbsent();
        assert.notInclude(
          (yield* notes.list()).notes.map((note) => note.id),
          "groceries"
        );

        yield* play.click(undo);
        yield* play.expect(groceriesLink).toExist();
        yield* play.expect(toast).toHaveAttribute("data-ending-style");
        assert.strictEqual(router.location().url, "/?tag=shopping");
        const restored = yield* notes.get("groceries");
        assert.strictEqual(restored.version, 1);
      })
    );

    it.effect("drops an unsaved draft without asking to save it", () =>
      Effect.gen(function* () {
        const notes = yield* Notes;
        const router = yield* Router.Router;
        const play = yield* HtmlPlay.make(App, appProps);

        yield* play.type(HtmlLocator.role("textbox", { name: "Note" }), "Oat");
        yield* play.click(
          HtmlLocator.role("button", { name: "Delete Groceries" })
        );
        assert.strictEqual(router.location().url, "/?tag=shopping");
        yield* play
          .expect(Locator.text("Your changes aren't saved."))
          .toBeAbsent();
        yield* play.expect(toast).toExist();

        yield* play.click(undo);
        const restored = yield* notes.get("groceries");
        assert.strictEqual(restored.body, "Milk, eggs, bread");
        assert.strictEqual(restored.version, 1);
      })
    );
  }
);

layer(appAt("/?tag=shopping"), { buildPerTest: true })(
  "App deleting a tag",
  (it) => {
    it.effect("deletes after asking, then puts it back from the toast", () =>
      Effect.gen(function* () {
        const notes = yield* Notes;
        const router = yield* Router.Router;
        const play = yield* HtmlPlay.make(App, appProps);
        const tagged = (yield* notes.list({ tag: "shopping" })).notes.map(
          (note) => note.id
        );

        yield* play.click(HtmlLocator.role("button", { name: "Tag options" }));
        yield* play.click(
          HtmlLocator.role("menuitem", { name: "Delete tag…" })
        );
        yield* play.click(HtmlLocator.role("button", { name: "Delete" }));
        assert.strictEqual(router.location().url, "/");
        const deleted = HtmlLocator.role("dialog", {
          name: "Deleted the tag “shopping”.",
        });
        yield* play.expect(deleted).toExist();
        assert.deepStrictEqual(
          (yield* notes.list({ tag: "shopping" })).notes,
          []
        );

        yield* play.click(undo);
        yield* play.expect(deleted).toHaveAttribute("data-ending-style");
        assert.deepStrictEqual(
          (yield* notes.list({ tag: "shopping" })).notes.map((note) => note.id),
          tagged
        );
        yield* play
          .expect(HtmlLocator.role("link", { name: "shopping, 1 note" }))
          .toExist();
      })
    );
  }
);

layer(appAt("/"), { buildPerTest: true })("App row menu", (it) => {
  it.effect("deletes from the list's menu and undoes from the toast", () =>
    Effect.gen(function* () {
      const notes = yield* Notes;
      const play = yield* HtmlPlay.make(App, appProps);

      yield* play.click(
        HtmlLocator.role("button", { name: "Actions for Groceries" })
      );
      yield* play.click(HtmlLocator.role("menuitem", { name: "Delete" }));
      yield* play.expect(groceriesLink).toBeAbsent();
      yield* play.expect(toast).toExist();
      assert.notInclude(
        (yield* notes.list()).notes.map((note) => note.id),
        "groceries"
      );

      yield* play.click(undo);
      yield* play.expect(groceriesLink).toExist();
      const restored = yield* notes.get("groceries");
      assert.strictEqual(restored.version, 1);
    })
  );

  it.effect(
    "pins from the list's menu, moving the note with a transition",
    () =>
      Effect.gen(function* () {
        const notes = yield* Notes;
        const play = yield* HtmlPlay.make(App, appProps);

        yield* play.click(
          HtmlLocator.role("button", { name: "Actions for Reading list" })
        );
        yield* play.click(HtmlLocator.role("menuitem", { name: "Pin" }));
        const reading = yield* notes.get("reading");
        assert.isTrue(reading.pinned);
        assert.deepStrictEqual(transitionsFor(play.root.log(), "PickedPin"), [
          ["reorder"],
        ]);
      })
  );
});

layer(appAt("/notes/groceries"), { buildPerTest: true })(
  "App offline",
  (it) => {
    it.effect(
      "holds a note's changes while offline, saves them on reconnect, and says so in the header",
      () =>
        Effect.gen(function* () {
          const notes = yield* Notes;
          const play = yield* HtmlPlay.make(App, appProps);
          const saveStatus = Locator.inside(
            HtmlLocator.role("form", { name: "Edit note" }),
            Locator.and(HtmlLocator.role("status"), Locator.tag("p"))
          );
          const offline = Locator.text("You're offline.");
          const backOnline = Locator.text("You're back online.");
          yield* play.expect(saveStatus).toHaveText("All changes saved");

          yield* TestHost.setOnline(false);
          yield* play.expect(offline).toExist();
          yield* play.type(
            HtmlLocator.role("textbox", { name: "Note" }),
            "Oat milk"
          );
          yield* TestClock.adjust("5 seconds");
          yield* play
            .expect(saveStatus)
            .toHaveText("Offline. Saves when you're back online.");
          assert.strictEqual(
            (yield* notes.get("groceries")).body,
            "Milk, eggs, bread"
          );

          yield* TestHost.setOnline(true);
          yield* play.expect(offline).toBeAbsent();
          yield* play.expect(backOnline).toExist();
          yield* play.expect(saveStatus).toHaveText("All changes saved");
          assert.strictEqual((yield* notes.get("groceries")).body, "Oat milk");

          yield* TestClock.adjust("3 seconds");
          yield* play.expect(backOnline).toBeAbsent();
        })
    );
  }
);
