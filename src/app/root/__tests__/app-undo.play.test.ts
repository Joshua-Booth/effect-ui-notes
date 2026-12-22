import { assert, layer } from "@effect/vitest";
import { Effect } from "effect";
import { TestClock } from "effect/testing";
import { Router } from "effect/ui";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { Locator } from "effect/ui/testing";

import { App, appProps } from "../app.ts";
import {
  appAt,
  deletedTrip,
  failAll,
  liveIds,
  pick,
  releaseAll,
  rowLink,
  tripFailed,
  undo,
} from "./held-app.ts";
import { Held } from "./held-notes.ts";

const dismiss = HtmlLocator.role("button", { name: "Dismiss" });
const undoFailed = Locator.text("Couldn't bring the note back. Try again.");
const deletedTag = HtmlLocator.role("dialog", {
  name: "Deleted the tag “shopping”.",
});
const tagLink = HtmlLocator.role("link", { name: "shopping, 1 note" });

const groceriesTags = Effect.gen(function* () {
  const held = yield* Held;
  return (yield* held.server.get("groceries")).tags;
});

layer(appAt("/"), { buildPerTest: true })("App undoing a note", (it) => {
  it.effect("finishes an Undo whose toast is dismissed meanwhile", () =>
    Effect.gen(function* () {
      const held = yield* Held;
      const play = yield* HtmlPlay.make(App, appProps);
      held.holdRequests("restore");

      yield* pick(play, "Trip to Wellington", "Delete");
      yield* play.click(undo);
      yield* play.click(dismiss);
      yield* play.expect(deletedTrip).toHaveAttribute("data-ending-style");
      yield* releaseAll(held.waiting("restore"));

      assert.include(yield* liveIds, "trip");
      yield* play.expect(rowLink("Trip to Wellington")).toExist();
    })
  );

  it.effect("holds the toast's timer while an Undo is on its way", () =>
    Effect.gen(function* () {
      const held = yield* Held;
      const play = yield* HtmlPlay.make(App, appProps);
      held.holdRequests("restore");

      yield* pick(play, "Trip to Wellington", "Delete");
      yield* TestClock.adjust("7 seconds");
      yield* play.click(undo);
      yield* TestClock.adjust("10 seconds");
      yield* play
        .expect(deletedTrip)
        .toHaveAttribute("data-ending-style", false);
      yield* releaseAll(held.waiting("restore"));

      assert.include(yield* liveIds, "trip");
      yield* play.expect(deletedTrip).toHaveAttribute("data-ending-style");
    })
  );

  it.effect(
    "sends the Undo of a delete still on its way after its toast is dismissed",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("delete");

        yield* pick(play, "Trip to Wellington", "Delete");
        yield* play.click(undo);
        yield* play.click(dismiss);
        yield* releaseAll(held.waiting("delete"));

        assert.include(yield* liveIds, "trip");
        yield* play.expect(rowLink("Trip to Wellington")).toExist();
      })
  );

  it.effect(
    "keeps the second delete's Undo when the first Undo's answer comes late",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const router = yield* Router.Router;
        const play = yield* HtmlPlay.make(App, appProps);

        yield* pick(play, "Trip to Wellington", "Delete");
        held.holdResponses("restore");
        yield* play.click(undo);
        yield* router.navigate("/notes/trip");
        yield* play.click(
          HtmlLocator.role("button", { name: "Delete Trip to Wellington" })
        );
        yield* releaseAll(held.waiting("restore"));
        held.letThrough("restore");
        assert.notInclude(yield* liveIds, "trip");

        yield* TestClock.adjust("1 second");
        yield* play.click(undo);
        assert.include(yield* liveIds, "trip");
      })
  );

  it.effect("says so and offers Undo again when the note can't come back", () =>
    Effect.gen(function* () {
      const held = yield* Held;
      const play = yield* HtmlPlay.make(App, appProps);
      held.holdRequests("restore");

      yield* pick(play, "Trip to Wellington", "Delete");
      yield* play.click(undo);
      yield* play.click(dismiss);
      yield* failAll(held.waiting("restore"));
      yield* play.expect(undoFailed).toExist();
      yield* TestClock.adjust("30 seconds");
      yield* play
        .expect(deletedTrip)
        .toHaveAttribute("data-ending-style", false);

      held.letThrough("restore");
      yield* play.click(undo);
      yield* play.expect(undoFailed).toBeAbsent();
      assert.include(yield* liveIds, "trip");
    })
  );

  it.effect(
    "offers Undo when a delete landed and only its answer was lost",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdResponses("delete");

        yield* pick(play, "Trip to Wellington", "Delete");
        yield* failAll(held.waiting("delete"));
        yield* play.expect(tripFailed).toBeAbsent();
        yield* play.expect(rowLink("Trip to Wellington")).toBeAbsent();

        yield* play.click(undo);
        assert.include(yield* liveIds, "trip");
      })
  );

  it.effect(
    "closes the toast when an Undo landed and only its answer was lost",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdResponses("restore");

        yield* pick(play, "Trip to Wellington", "Delete");
        yield* play.click(undo);
        yield* failAll(held.waiting("restore"));

        yield* play.expect(undoFailed).toBeAbsent();
        yield* play.expect(deletedTrip).toHaveAttribute("data-ending-style");
        yield* play.expect(rowLink("Trip to Wellington")).toExist();
      })
  );
});

const deleteTag = Effect.fn(function* (
  play: HtmlPlay.HtmlPlay<any, any, any, any>
) {
  yield* play.click(HtmlLocator.role("button", { name: "Tag options" }));
  yield* play.click(HtmlLocator.role("menuitem", { name: "Delete tag…" }));
  yield* play.click(HtmlLocator.role("button", { name: "Delete" }));
});

layer(appAt("/?tag=shopping"), { buildPerTest: true })(
  "App undoing a tag",
  (it) => {
    it.effect("finishes an Undo whose toast is dismissed meanwhile", () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("restoreTag");

        yield* deleteTag(play);
        yield* play.click(undo);
        yield* play.click(dismiss);
        yield* releaseAll(held.waiting("restoreTag"));

        assert.deepStrictEqual(yield* groceriesTags, ["shopping"]);
        yield* play.expect(tagLink).toExist();
      })
    );

    it.effect("still offers Undo when only the delete's answer was lost", () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdResponses("deleteTag");

        yield* deleteTag(play);
        yield* failAll(held.waiting("deleteTag"));
        yield* play.expect(deletedTag).toExist();
        assert.deepStrictEqual(yield* groceriesTags, []);

        yield* play.click(undo);
        assert.deepStrictEqual(yield* groceriesTags, ["shopping"]);
      })
    );

    it.effect(
      "puts the tag back after a lost answer, even if the list never loaded",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          held.holdRequests("list");
          held.holdResponses("deleteTag");
          const play = yield* HtmlPlay.make(App, appProps);

          yield* deleteTag(play);
          yield* failAll(held.waiting("deleteTag"));
          yield* TestClock.adjust("5 seconds");
          yield* play.click(undo);
          assert.deepStrictEqual(yield* groceriesTags, ["shopping"]);
        })
    );

    it.effect("keeps the tag when its notes can't be read first", () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("taggedNotes");

        yield* deleteTag(play);
        yield* failAll(held.waiting("taggedNotes"));

        yield* play
          .expect(
            Locator.text("Couldn't delete the tag “shopping”. Try again.")
          )
          .toExist();
        assert.deepStrictEqual(yield* groceriesTags, ["shopping"]);
      })
    );

    it.effect(
      "closes the toast when an Undo landed and only its answer was lost",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          const play = yield* HtmlPlay.make(App, appProps);
          held.holdResponses("restoreTag");

          yield* deleteTag(play);
          yield* play.click(undo);
          yield* failAll(held.waiting("restoreTag"));

          yield* play.expect(deletedTag).toHaveAttribute("data-ending-style");
          yield* play.expect(tagLink).toExist();
        })
    );
  }
);
