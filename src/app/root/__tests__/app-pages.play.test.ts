import { assert, layer } from "@effect/vitest";
import { Effect } from "effect";
import { TestClock } from "effect/testing";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { Locator } from "effect/ui/testing";

import { manyNotes } from "#shared/testing";

import { App, appProps } from "../app.ts";
import { appAt, failAll, pick, releaseAll, undo } from "./held-app.ts";
import { Held } from "./held-notes.ts";

const row = (index: number) =>
  HtmlLocator.role("link", { name: new RegExp(`^Note ${index}(?!\\d)`) });
const showMore = HtmlLocator.role("button", { name: "Show more" });
const tryAgain = HtmlLocator.role("button", { name: "Try again" });

// The size the list tells screen readers, or -1 while there are more to load.
const listSize = (size: number) => Locator.attr("aria-setsize", String(size));

layer(appAt("/", manyNotes(230)), { buildPerTest: true })(
  "App with more notes than fit on one page",
  (it) => {
    it.effect("loads one page for each request, until there are no more", () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        yield* play.expect(listSize(-1)).toHaveCount(30);
        held.holdRequests("list");

        yield* play.click(showMore);
        yield* play.click(showMore);
        const loading = held.waiting("list");
        assert.lengthOf(loading, 1);
        yield* releaseAll(loading);
        assert.lengthOf(held.waiting("list"), 0);

        held.letThrough("list");
        yield* play.click(showMore);
        yield* play.expect(showMore).toBeAbsent();
        yield* play.expect(listSize(230)).toHaveCount(30);
      })
    );

    it.effect("keeps the loaded notes when more can't load, and retries", () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("list");

        yield* play.click(showMore);
        yield* failAll(held.waiting("list"));
        yield* play.expect(Locator.text("Couldn't load more notes.")).toExist();
        yield* play.expect(row(0)).toExist();

        held.letThrough("list");
        yield* play.click(tryAgain);
        yield* play.expect(tryAgain).toBeAbsent();
        yield* play.click(showMore);
        yield* play.expect(listSize(230)).toHaveCount(30);
      })
    );

    it.effect("keeps every loaded page through a delete and its Undo", () =>
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(App, appProps);
        yield* play.click(showMore);
        yield* play.click(showMore);

        yield* pick(play, "Note 5", "Delete");
        yield* play.expect(row(5)).toBeAbsent();
        yield* play.expect(listSize(229)).toHaveCount(30);

        yield* play.click(undo);
        yield* play.expect(row(5)).toExist();
        yield* play.expect(listSize(230)).toHaveCount(30);
      })
    );

    it.effect(
      "keeps a deleted note hidden, however long the pages take to reload",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          const play = yield* HtmlPlay.make(App, appProps);
          yield* play.click(showMore);
          held.holdRequests("list");

          yield* pick(play, "Note 5", "Delete");
          yield* releaseAll(held.waiting("list"));
          yield* TestClock.adjust("20 seconds");
          yield* play.expect(row(5)).toBeAbsent();

          yield* releaseAll(held.waiting("list"));
          yield* play.expect(row(5)).toBeAbsent();
          yield* play.expect(row(6)).toExist();
        })
    );
  }
);
