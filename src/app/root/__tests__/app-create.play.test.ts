import { assert, layer } from "@effect/vitest";
import { Effect } from "effect";
import { TestClock } from "effect/testing";
import { Router } from "effect/ui";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { Locator } from "effect/ui/testing";

import { App, appProps } from "../app.ts";
import { appAt, failAll } from "./held-app.ts";
import { Held } from "./held-notes.ts";

const newNote = HtmlLocator.role("textbox", { name: "New note" });
const create = HtmlLocator.role("button", { name: "Create note" });
const createFailed = Locator.text(
  "Couldn't create the note. Check your connection, then try again."
);

const notesNamed = (title: string) =>
  Effect.gen(function* () {
    const held = yield* Held;
    return (yield* held.server.list({})).filter((note) => note.title === title);
  });

layer(appAt("/"), { buildPerTest: true })("App creating a note", (it) => {
  it.effect(
    "opens the note when it was made and only its answer was lost",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const router = yield* Router.Router;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdResponses("create");

        yield* play.type(newNote, "Ferry times");
        yield* play.click(create);
        yield* failAll(held.waiting("create"));

        const [made, ...copies] = yield* notesNamed("Ferry times");
        assert.lengthOf(copies, 0);
        assert.strictEqual(router.location().url, `/notes/${made?.id}`);
      })
  );

  it.effect("makes one note when the user has to create it twice", () =>
    Effect.gen(function* () {
      const held = yield* Held;
      const router = yield* Router.Router;
      const play = yield* HtmlPlay.make(App, appProps);
      held.holdResponses("create");
      held.holdRequests("get");

      yield* play.type(newNote, "Ferry times");
      yield* play.click(create);
      yield* failAll(held.waiting("create"));
      yield* TestClock.adjust("5 seconds");
      yield* play.expect(createFailed).toExist();
      held.letThrough("create", "get");

      yield* play.click(create);
      const [made, ...copies] = yield* notesNamed("Ferry times");
      assert.lengthOf(copies, 0);
      assert.strictEqual(router.location().url, `/notes/${made?.id}`);
    })
  );

  it.effect("says so when the note wasn't made", () =>
    Effect.gen(function* () {
      const held = yield* Held;
      const play = yield* HtmlPlay.make(App, appProps);
      held.holdRequests("create");

      yield* play.type(newNote, "Ferry times");
      yield* play.click(create);
      yield* failAll(held.waiting("create"));

      yield* play.expect(createFailed).toExist();
      assert.isEmpty(yield* notesNamed("Ferry times"));
    })
  );
});
