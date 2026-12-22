import { assert, layer } from "@effect/vitest";
import { Effect } from "effect";
import { TestClock } from "effect/testing";
import { Router } from "effect/ui";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";

import { App, appProps } from "../app.ts";
import {
  actionsFor,
  appAt,
  failAll,
  menuItem,
  pick,
  pinFailed,
  releaseAll,
  releaseInTurn,
} from "./held-app.ts";
import { Held } from "./held-notes.ts";

const pinButton = HtmlLocator.role("button", { name: "Pin Groceries" });
const pinnedGroup = HtmlLocator.role("heading", { name: "Pinned" });

const isPinned = (id: string) =>
  Effect.gen(function* () {
    const held = yield* Held;
    return (yield* held.server.get(id)).pinned;
  });

layer(appAt("/notes/groceries"), { buildPerTest: true })(
  "App pins from the note page",
  (it) => {
    it.effect(
      "finishes a pin after the page is left, and shows it in the list meanwhile",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          const router = yield* Router.Router;
          const play = yield* HtmlPlay.make(App, appProps);
          held.holdRequests("setPinned");

          yield* play.click(pinButton);
          yield* router.navigate("/");
          yield* play.expect(actionsFor("Groceries")).toExist();
          yield* play.expect(pinnedGroup).toBeAbsent();
          yield* releaseAll(held.waiting("setPinned"));

          assert.isFalse(yield* isPinned("groceries"));
          yield* play.expect(pinnedGroup).toBeAbsent();
        })
    );

    it.effect("sends the last of two quick clicks after the page is left", () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const router = yield* Router.Router;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("setPinned");

        yield* play.click(pinButton);
        yield* play.click(pinButton);
        yield* router.navigate("/");
        yield* releaseInTurn("setPinned");

        assert.isTrue(yield* isPinned("groceries"));
        yield* play.expect(pinnedGroup).toExist();
      })
    );

    it.effect(
      "says a pin failed after the page is left, until the next try",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          const router = yield* Router.Router;
          const play = yield* HtmlPlay.make(App, appProps);
          held.holdRequests("setPinned");

          yield* play.click(pinButton);
          yield* router.navigate("/");
          yield* failAll(held.waiting("setPinned"));
          yield* play.expect(pinFailed).toExist();
          yield* play.expect(pinnedGroup).toExist();

          yield* pick(play, "Groceries", "Unpin");
          yield* play
            .expect(
              HtmlLocator.role("dialog", {
                name: "Couldn't update the pin. Try again.",
              })
            )
            .toHaveAttribute("data-ending-style");
        })
    );

    it.effect(
      "says nothing when a pin landed and only its answer was lost",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          const play = yield* HtmlPlay.make(App, appProps);
          held.holdResponses("setPinned");

          yield* play.click(pinButton);
          yield* failAll(held.waiting("setPinned"));

          assert.isFalse(yield* isPinned("groceries"));
          yield* play
            .expect(pinButton)
            .toHaveAttribute("aria-pressed", "false");
          yield* play.expect(pinFailed).toBeAbsent();
        })
    );

    it.effect(
      "sends the last click when the answer to the one before it was lost",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          const play = yield* HtmlPlay.make(App, appProps);
          held.holdResponses("setPinned");
          held.holdRequests("get");

          yield* play.click(pinButton);
          yield* play.click(pinButton);
          yield* failAll(held.waiting("setPinned"));
          yield* TestClock.adjust("5 seconds");
          held.letThrough("get");
          yield* releaseAll(held.waiting("get"));
          yield* releaseInTurn("setPinned");

          assert.isTrue(yield* isPinned("groceries"));
          yield* play.expect(pinButton).toHaveAttribute("aria-pressed", "true");
        })
    );
  }
);

layer(appAt("/"), { buildPerTest: true })("App pins from the list", (it) => {
  it.effect(
    "sends pin then unpin from the row menu after the list is left",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const router = yield* Router.Router;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("setPinned");

        yield* pick(play, "Reading list", "Pin");
        yield* pick(play, "Reading list", "Unpin");
        yield* router.navigate("/notes/trip");
        yield* releaseInTurn("setPinned");

        assert.isFalse(yield* isPinned("reading"));
        yield* router.navigate("/");
        yield* play.click(actionsFor("Reading list"));
        yield* play.expect(menuItem("Pin")).toExist();
      })
  );
});
