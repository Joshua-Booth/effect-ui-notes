import { assert, layer } from "@effect/vitest";
import { Effect } from "effect";
import { TestClock } from "effect/testing";
import { Router } from "effect/ui";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { Locator, TestHost } from "effect/ui/testing";

import { App, appProps } from "../app.ts";
import { appAt, failAll, releaseAll, rowLink } from "./held-app.ts";
import { Held } from "./held-notes.ts";

const box = HtmlLocator.role("searchbox", { name: "Search notes" });
const noMatches = Locator.text("No notes match “zebra”.");
const noNotes = Locator.text("No notes");
const found = (text: string) =>
  Locator.and(HtmlLocator.role("status"), Locator.text(text));
const tagOptions = HtmlLocator.role("button", { name: "Tag options" });
const typingPause = TestClock.adjust("200 millis");

layer(appAt("/"), { buildPerTest: true })("App search", (it) => {
  it.effect("searches once typing stops, and stays in the box", () =>
    Effect.gen(function* () {
      const held = yield* Held;
      const router = yield* Router.Router;
      const play = yield* HtmlPlay.make(App, appProps);
      yield* play.expect(rowLink("Groceries")).toExist();
      held.holdRequests("list");

      yield* play.click(box);
      yield* play.type(box, "fer");
      yield* play.type(box, "ferry");
      assert.lengthOf(held.waiting("list"), 0);
      yield* play.expect(box).toBeFocused();
      assert.strictEqual(router.location().url, "/?q=ferry");

      yield* typingPause;
      yield* TestHost.settle;
      const searches = held.waiting("list");
      assert.lengthOf(searches, 1);
      yield* play.expect(rowLink("Groceries")).toExist();
      yield* releaseAll(searches);
      yield* play.expect(rowLink("Trip to Wellington")).toExist();
      yield* play.expect(rowLink("Groceries")).toBeAbsent();
      yield* play.expect(found("1 note found")).toExist();
      yield* play.expect(box).toBeFocused();
    })
  );

  it.effect("shows no notes from another search when one fails", () =>
    Effect.gen(function* () {
      const held = yield* Held;
      const play = yield* HtmlPlay.make(App, appProps);
      yield* play.expect(rowLink("Groceries")).toExist();
      held.holdRequests("list");
      yield* play.type(box, "ferry");
      yield* typingPause;
      yield* TestHost.settle;
      yield* failAll(held.waiting("list"));

      yield* play.expect(Locator.text("Couldn't load your notes.")).toExist();
      yield* play.expect(rowLink("Groceries")).toBeAbsent();
    })
  );
});

layer(appAt("/?tag=travel&q=zebra"), { buildPerTest: true })(
  "App search that finds nothing",
  (it) => {
    it.effect("never says there are no notes while the full list loads", () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        yield* play.expect(noMatches).toExist();
        yield* play.expect(tagOptions).toExist();
        held.holdRequests("list");

        yield* play.type(box, "");
        yield* typingPause;
        yield* TestHost.settle;
        yield* play.expect(noNotes).toBeAbsent();
        yield* play.expect(Locator.text("Loading notes…")).toExist();
        yield* play.expect(tagOptions).toExist();

        yield* releaseAll(held.waiting("list"));
        yield* play.expect(rowLink("Trip to Wellington")).toExist();
      })
    );
  }
);
