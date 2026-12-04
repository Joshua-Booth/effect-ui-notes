import { assert, layer } from "@effect/vitest";
import { Effect, Layer } from "effect";
import { KeyValueStore } from "effect/persistence";
import { AtomRegistry } from "effect/reactivity";
import { TestClock } from "effect/testing";
import { Router } from "effect/ui";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { Locator, TestHost } from "effect/ui/testing";

import { AppRoute } from "#shared/routes";
import { sampleNotes } from "#shared/testing";

import { App, appProps } from "../app.ts";
import { Held, type HeldCall, heldNotes } from "./held-notes.ts";

const appAt = (url: string) =>
  Layer.mergeAll(
    Router.memory({ routes: AppRoute, url }),
    AtomRegistry.layer,
    KeyValueStore.layerMemory,
    heldNotes(sampleNotes)
  ).pipe(Layer.provideMerge(TestHost.layer()));

type AnyPlay = HtmlPlay.HtmlPlay<any, any, any, any>;

const actionsFor = (title: string) =>
  HtmlLocator.role("button", { name: `Actions for ${title}` });
const menuItem = (name: string) => HtmlLocator.role("menuitem", { name });
const rowLink = (title: string) =>
  HtmlLocator.role("link", { name: new RegExp(`^${title}`) });
const body = HtmlLocator.role("textbox", { name: "Note" });
const save = HtmlLocator.role("button", { name: "Save" });
const status = Locator.inside(
  HtmlLocator.role("form", { name: "Edit note" }),
  Locator.and(HtmlLocator.role("status"), Locator.tag("p"))
);
const undo = HtmlLocator.role("button", { name: "Undo" });
const pinFailed = Locator.text("Couldn't update the pin. Try again.");
const deletedTrip = HtmlLocator.role("dialog", {
  name: "Deleted “Trip to Wellington”.",
});
const tripFailed = HtmlLocator.role("dialog", {
  name: "Couldn't delete “Trip to Wellington”. Try again.",
});

const pick = Effect.fn(function* (play: AnyPlay, title: string, item: string) {
  yield* play.click(actionsFor(title));
  yield* play.click(menuItem(item));
});

const releaseAll = Effect.fn(function* (calls: ReadonlyArray<HeldCall>) {
  const held = yield* Held;
  for (const call of calls) {
    yield* held.release(call);
    yield* TestHost.settle;
  }
});

const failAll = Effect.fn(function* (calls: ReadonlyArray<HeldCall>) {
  const held = yield* Held;
  for (const call of calls) {
    yield* held.fail(call);
    yield* TestHost.settle;
  }
});

const releaseInTurn = Effect.fn(function* (method: HeldCall["method"]) {
  const held = yield* Held;
  for (let calls = held.waiting(method); calls.length > 0;) {
    yield* releaseAll(calls);
    calls = held.waiting(method);
  }
});

const liveIds = Effect.gen(function* () {
  const held = yield* Held;
  return (yield* held.server.list({})).map((note) => note.id);
});

layer(appAt("/"), { buildPerTest: true })("App races on the list", (it) => {
  it.effect(
    "sends pin then unpin from the row menu in click order, so the note ends unpinned",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("setPinned");

        yield* pick(play, "Reading list", "Pin");
        yield* pick(play, "Reading list", "Unpin");
        const [pin, ...early] = held.waiting("setPinned");
        assert.deepStrictEqual(pin?.args, ["reading", true]);
        assert.lengthOf(early, 0);

        yield* releaseAll([pin!]);
        const [unpin, ...rest] = held.waiting("setPinned");
        assert.deepStrictEqual(unpin?.args, ["reading", false]);
        assert.lengthOf(rest, 0);
        yield* releaseAll([unpin!]);

        assert.isFalse((yield* held.server.get("reading")).pinned);
      })
  );

  it.effect(
    "ends unpinned when pin then unpin reach the server in the order they were picked",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("setPinned");

        yield* pick(play, "Reading list", "Pin");
        yield* pick(play, "Reading list", "Unpin");
        yield* releaseInTurn("setPinned");

        assert.isFalse((yield* held.server.get("reading")).pinned);
        yield* play.click(actionsFor("Reading list"));
        yield* play.expect(menuItem("Pin")).toExist();
      })
  );

  it.effect(
    "shows no pin error for a note the user deleted while its pin was on the way",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("setPinned");

        yield* pick(play, "Reading list", "Pin");
        yield* pick(play, "Reading list", "Delete");
        yield* play.expect(rowLink("Reading list")).toBeAbsent();
        yield* releaseAll(held.waiting("setPinned"));

        assert.notInclude(yield* liveIds, "reading");
        yield* play.expect(pinFailed).toBeAbsent();
      })
  );

  it.effect(
    "keeps two notes deleted in quick succession gone, whichever delete lands first",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("delete");

        yield* pick(play, "Trip to Wellington", "Delete");
        yield* pick(play, "Reading list", "Delete");
        const [trip, reading] = held.waiting("delete");

        yield* releaseAll([reading!]);
        yield* play.expect(rowLink("Trip to Wellington")).toBeAbsent();
        yield* play.expect(rowLink("Reading list")).toBeAbsent();
        yield* releaseAll([trip!]);

        yield* play.expect(rowLink("Trip to Wellington")).toBeAbsent();
        yield* play.expect(rowLink("Reading list")).toBeAbsent();
        const live = yield* liveIds;
        assert.notInclude(live, "trip");
        assert.notInclude(live, "reading");
        yield* play
          .expect(
            HtmlLocator.role("dialog", { name: "Deleted “Reading list”." })
          )
          .toExist();
      })
  );

  it.effect(
    "never brings back a note deleted while an older copy of the list is still loading",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const router = yield* Router.Router;
        const play = yield* HtmlPlay.make(App, appProps);
        yield* router.navigate("/notes/reading");
        held.holdResponses("list");
        yield* play.type(body, "Dune");
        yield* play.click(save);
        yield* play.expect(status).toHaveText("All changes saved");
        yield* router.navigate("/");
        yield* TestHost.settle;
        const [older] = held.waiting("list");
        assert.isDefined(older);

        yield* pick(play, "Trip to Wellington", "Delete");
        yield* play.expect(rowLink("Trip to Wellington")).toBeAbsent();
        const newer = held.waiting("list").filter((call) => call !== older);

        yield* releaseAll([...newer, older!]);

        yield* play.expect(rowLink("Trip to Wellington")).toBeAbsent();
        yield* play.expect(rowLink("Garden plans")).toExist();
        assert.notInclude(yield* liveIds, "trip");
      })
  );

  it.effect(
    "finishes a delete after the user opens another note, and still offers Undo",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const router = yield* Router.Router;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("delete");

        yield* pick(play, "Trip to Wellington", "Delete");
        yield* router.navigate("/notes/reading");
        yield* play
          .expect(HtmlLocator.role("textbox", { name: "Title" }))
          .toHaveValue("Reading list");
        yield* releaseAll(held.waiting("delete"));

        assert.notInclude(yield* liveIds, "trip");
        yield* play
          .expect(
            HtmlLocator.role("dialog", {
              name: "Deleted “Trip to Wellington”.",
            })
          )
          .toExist();
      })
  );

  it.effect(
    "shows the delete's toast at once, and starts its timer once the delete lands",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("delete");

        yield* pick(play, "Trip to Wellington", "Delete");
        yield* play.expect(deletedTrip).toExist();
        yield* play.expect(undo).toHaveAttribute("aria-disabled", false);
        yield* TestClock.adjust("30 seconds");
        yield* play
          .expect(deletedTrip)
          .toHaveAttribute("data-ending-style", false);

        yield* releaseAll(held.waiting("delete"));
        yield* play
          .expect(deletedTrip)
          .toHaveAttribute("data-ending-style", false);
        yield* TestClock.adjust("8 seconds");
        yield* play.expect(deletedTrip).toHaveAttribute("data-ending-style");
        assert.notInclude(yield* liveIds, "trip");
      })
  );

  it.effect(
    "lets Undo wait for a delete still on its way, then brings the note back",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("delete", "restore");

        yield* pick(play, "Trip to Wellington", "Delete");
        yield* play.click(undo);
        yield* play.expect(undo).toHaveAttribute("aria-disabled", "true");
        assert.isEmpty(held.waiting("restore"));

        yield* releaseAll(held.waiting("delete"));
        assert.notInclude(yield* liveIds, "trip");
        yield* releaseAll(held.waiting("restore"));

        assert.include(yield* liveIds, "trip");
        yield* play.expect(rowLink("Trip to Wellington")).toExist();
        yield* play.expect(deletedTrip).toHaveAttribute("data-ending-style");
      })
  );

  it.effect(
    "turns the toast into the error when the delete fails, and shows the note again",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("delete");

        yield* pick(play, "Trip to Wellington", "Delete");
        yield* play.expect(rowLink("Trip to Wellington")).toBeAbsent();
        yield* failAll(held.waiting("delete"));

        yield* play.expect(tripFailed).toExist();
        yield* play.expect(deletedTrip).toBeAbsent();
        yield* play.expect(undo).toBeAbsent();
        yield* play.expect(rowLink("Trip to Wellington")).toExist();
        assert.include(yield* liveIds, "trip");
      })
  );

  it.effect(
    "shows a failed delete's error even after its toast was dismissed",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("delete");

        yield* pick(play, "Trip to Wellington", "Delete");
        yield* play.click(HtmlLocator.role("button", { name: "Dismiss" }));
        yield* play.expect(deletedTrip).toHaveAttribute("data-ending-style");
        yield* failAll(held.waiting("delete"));

        yield* play.expect(tripFailed).toExist();
        yield* play
          .expect(tripFailed)
          .toHaveAttribute("data-ending-style", false);
      })
  );

  it.effect(
    "keeps a note Undo brought back, even when the delete's older reload lands after it",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdResponses("list");

        yield* pick(play, "Trip to Wellington", "Delete");
        const afterDelete = held.waiting("list");
        assert.isNotEmpty(afterDelete);
        yield* TestClock.adjust("5 seconds");
        yield* play.click(undo);
        assert.include(yield* liveIds, "trip");
        const afterUndo = held
          .waiting("list")
          .filter((call) => !afterDelete.includes(call));

        yield* releaseAll([...afterUndo, ...afterDelete]);

        yield* play.expect(rowLink("Trip to Wellington")).toExist();
      })
  );
});

layer(appAt("/?tag=shopping"), { buildPerTest: true })(
  "App races on deleting a tag",
  (it) => {
    it.effect(
      "goes to all notes as soon as the delete is confirmed, and offers Undo once it lands",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          const router = yield* Router.Router;
          const play = yield* HtmlPlay.make(App, appProps);
          held.holdRequests("deleteTag");

          yield* play.click(
            HtmlLocator.role("button", { name: "Tag options" })
          );
          yield* play.click(
            HtmlLocator.role("menuitem", { name: "Delete tag…" })
          );
          yield* play.click(HtmlLocator.role("button", { name: "Delete" }));
          assert.strictEqual(router.location().url, "/");
          yield* play.expect(rowLink("Groceries")).toExist();
          yield* play
            .expect(
              Locator.inside(
                HtmlLocator.role("list", { name: "All notes" }),
                Locator.text("shopping")
              )
            )
            .toBeAbsent();
          yield* play.expect(undo).toBeAbsent();

          yield* releaseAll(held.waiting("deleteTag"));
          assert.deepStrictEqual(
            (yield* held.server.get("groceries")).tags,
            []
          );
          yield* play
            .expect(
              HtmlLocator.role("dialog", {
                name: "Deleted the tag “shopping”.",
              })
            )
            .toExist();
        })
    );

    it.effect(
      "keeps a tag Undo put back, even when the delete's older reloads land after it",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          const play = yield* HtmlPlay.make(App, appProps);
          held.holdResponses("list", "listTags");

          yield* play.click(
            HtmlLocator.role("button", { name: "Tag options" })
          );
          yield* play.click(
            HtmlLocator.role("menuitem", { name: "Delete tag…" })
          );
          yield* play.click(HtmlLocator.role("button", { name: "Delete" }));
          const afterDelete = [
            ...held.waiting("list"),
            ...held.waiting("listTags"),
          ];
          yield* TestClock.adjust("5 seconds");
          yield* play.click(undo);
          yield* play.click(undo);
          assert.deepStrictEqual((yield* held.server.get("groceries")).tags, [
            "shopping",
          ]);
          const afterUndo = [
            ...held.waiting("list"),
            ...held.waiting("listTags"),
          ].filter((call) => !afterDelete.includes(call));

          yield* releaseAll([...afterUndo, ...afterDelete]);

          yield* play
            .expect(HtmlLocator.role("link", { name: "shopping, 1 note" }))
            .toExist();
          assert.strictEqual((yield* held.server.get("groceries")).version, 3);
        })
    );
  }
);

layer(appAt("/notes/groceries"), { buildPerTest: true })(
  "App races between the list and the editor",
  (it) => {
    it.effect(
      "leaves for the list as soon as Delete is pressed, without the note in it",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          const router = yield* Router.Router;
          const play = yield* HtmlPlay.make(App, appProps);
          yield* play.expect(body).toHaveValue("Milk, eggs, bread");
          held.holdRequests("delete");

          yield* play.click(
            HtmlLocator.role("button", { name: "Delete Groceries" })
          );
          assert.strictEqual(router.location().url, "/");
          yield* play.expect(rowLink("Reading list")).toExist();
          yield* play.expect(rowLink("Groceries")).toBeAbsent();

          yield* releaseAll(held.waiting("delete"));
          yield* play.expect(rowLink("Groceries")).toBeAbsent();
          assert.notInclude(yield* liveIds, "groceries");
          yield* play
            .expect(
              HtmlLocator.role("dialog", { name: "Deleted “Groceries”." })
            )
            .toExist();
        })
    );

    it.effect("a note saved on the way out reopens with the saved text", () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const router = yield* Router.Router;
        const play = yield* HtmlPlay.make(App, appProps);

        yield* play.type(body, "Oat milk");
        assert.strictEqual(yield* router.navigate("/"), "blocked");
        yield* TestHost.settle;
        assert.strictEqual(router.location().url, "/");
        assert.strictEqual(
          (yield* held.server.get("groceries")).body,
          "Oat milk"
        );

        yield* router.navigate("/notes/groceries");
        yield* play.expect(body).toHaveValue("Oat milk");
        yield* play.type(body, "Oat milk, eggs");
        yield* play.click(save);
        yield* play.expect(status).toHaveText("All changes saved");
      })
    );

    it.effect(
      "after deleting a tag, reopening a note opens the new copy, so the first save goes through",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          const router = yield* Router.Router;
          const play = yield* HtmlPlay.make(App, appProps);
          yield* play.expect(body).toHaveValue("Milk, eggs, bread");

          yield* router.navigate("/?tag=shopping");
          yield* play.click(
            HtmlLocator.role("button", { name: "Tag options" })
          );
          yield* play.click(
            HtmlLocator.role("menuitem", { name: "Delete tag…" })
          );
          yield* play.click(HtmlLocator.role("button", { name: "Delete" }));
          assert.deepStrictEqual(
            (yield* held.server.get("groceries")).tags,
            []
          );

          yield* router.navigate("/notes/groceries");
          yield* play.type(body, "Milk, eggs, bread, oat milk");
          yield* play.click(save);

          yield* play.expect(status).toHaveText("All changes saved");
          const stored = yield* held.server.get("groceries");
          assert.strictEqual(stored.body, "Milk, eggs, bread, oat milk");
          assert.deepStrictEqual(stored.tags, []);
        })
    );

    it.effect(
      "flips the note page's pin at every quick click, then sends one follow-up, so the server ends at the last click",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          const play = yield* HtmlPlay.make(App, appProps);
          const pinButton = HtmlLocator.role("button", {
            name: "Pin Groceries",
          });
          held.holdRequests("setPinned");

          for (const pressed of ["false", "true", "false", "true"]) {
            yield* play.click(pinButton);
            yield* play
              .expect(pinButton)
              .toHaveAttribute("aria-pressed", pressed);
          }
          const sent = held.waiting("setPinned");
          assert.strictEqual(sent.length, 1);

          yield* releaseAll(sent);
          const followUps = held.waiting("setPinned");
          assert.strictEqual(followUps.length, 1);
          yield* releaseAll(followUps);
          assert.strictEqual(held.waiting("setPinned").length, 0);

          yield* play.expect(pinButton).toHaveAttribute("aria-pressed", "true");
          yield* play.expect(pinFailed).toBeAbsent();
          assert.isTrue((yield* held.server.get("groceries")).pinned);
        })
    );

    it.effect(
      "keeps both an unpin and a save made at once from the note page, whichever lands first",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          const play = yield* HtmlPlay.make(App, appProps);
          const pinButton = HtmlLocator.role("button", {
            name: "Pin Groceries",
          });
          held.holdRequests("save", "setPinned");

          yield* play.type(body, "Oat milk");
          yield* play.click(save);
          yield* play.click(pinButton);
          yield* play
            .expect(pinButton)
            .toHaveAttribute("aria-pressed", "false");
          const [saving] = held.waiting("save");
          const [unpinning] = held.waiting("setPinned");

          yield* releaseAll([unpinning!]);
          yield* play.expect(status).toHaveText("Saving…");
          yield* releaseAll([saving!]);

          yield* play.expect(status).toHaveText("All changes saved");
          yield* play
            .expect(pinButton)
            .toHaveAttribute("aria-pressed", "false");
          const stored = yield* held.server.get("groceries");
          assert.strictEqual(stored.body, "Oat milk");
          assert.isFalse(stored.pinned);
          assert.strictEqual(stored.version, 2);
        })
    );

    it.effect(
      "ends deleted, and Undo brings the note back, when Delete is clicked during a save",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          const router = yield* Router.Router;
          const play = yield* HtmlPlay.make(App, appProps);
          held.holdRequests("save");

          yield* play.type(body, "Oat milk");
          yield* play.click(save);
          yield* play.click(
            HtmlLocator.role("button", { name: "Delete Groceries" })
          );
          assert.strictEqual(router.location().url, "/");
          yield* releaseAll(held.waiting("save"));
          assert.notInclude(yield* liveIds, "groceries");

          yield* play.click(undo);
          const restored = yield* held.server.get("groceries");
          assert.include(["Milk, eggs, bread", "Oat milk"], restored.body);
          yield* play.expect(rowLink("Groceries")).toExist();
        })
    );
  }
);
