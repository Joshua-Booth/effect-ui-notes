import { assert, layer } from "@effect/vitest";
import { Effect } from "effect";
import { Router } from "effect/ui";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { Locator } from "effect/ui/testing";

import { App, appProps } from "../app.ts";
import { appAt, failAll, releaseAll, releaseInTurn } from "./held-app.ts";
import { Held } from "./held-notes.ts";

const tagOptions = HtmlLocator.role("button", { name: "Tag options" });
const colorItem = (name: string) => HtmlLocator.role("menuitemradio", { name });
const colorFailed = Locator.text("Couldn't save the tag colour. Try again.");

const blue = "#0090ff";

const pickColor = Effect.fn(function* (
  play: HtmlPlay.HtmlPlay<any, any, any, any>,
  name: string
) {
  yield* play.click(tagOptions);
  yield* play.click(colorItem(name));
});

const savedColor = Effect.gen(function* () {
  const held = yield* Held;
  const tags = yield* held.server.listTags();
  return tags.find((tag) => tag.name === "shopping")?.color;
});

layer(appAt("/?tag=shopping"), { buildPerTest: true })(
  "App tag colours",
  (it) => {
    it.effect("saves the colour picked from the tag's menu", () =>
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(App, appProps);
        yield* play.click(tagOptions);
        yield* play
          .expect(colorItem("No colour"))
          .toHaveAttribute("aria-checked", "true");
        yield* play.click(colorItem("Blue"));
        yield* play.expect(colorItem("Blue")).toBeAbsent();

        assert.strictEqual(yield* savedColor, blue);
        yield* play.click(tagOptions);
        yield* play
          .expect(colorItem("Blue"))
          .toHaveAttribute("aria-checked", "true");
      })
    );

    it.effect("saves the last colour picked after the list is left", () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const router = yield* Router.Router;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("setTagColor");

        yield* pickColor(play, "Red");
        yield* pickColor(play, "Blue");
        yield* router.navigate("/notes/groceries");
        yield* releaseInTurn("setTagColor");

        assert.strictEqual(yield* savedColor, blue);
      })
    );

    it.effect("says a colour wasn't saved after the list is left", () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const router = yield* Router.Router;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("setTagColor");

        yield* pickColor(play, "Blue");
        yield* router.navigate("/notes/groceries");
        yield* failAll(held.waiting("setTagColor"));

        yield* play.expect(colorFailed).toExist();
        assert.isNull(yield* savedColor);
      })
    );

    it.effect("says nothing when only the answer was lost", () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdResponses("setTagColor");

        yield* pickColor(play, "Blue");
        yield* failAll(held.waiting("setTagColor"));

        yield* play.expect(colorFailed).toBeAbsent();
        assert.strictEqual(yield* savedColor, blue);
        yield* releaseAll(held.waiting("setTagColor"));
      })
    );
  }
);
