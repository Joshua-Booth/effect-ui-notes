import { assert, layer } from "@effect/vitest";
import { Effect } from "effect";
import { TestClock } from "effect/testing";
import { Router } from "effect/ui";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { Locator, TestHost } from "effect/ui/testing";

import { App, appProps } from "../app.ts";
import { appAt, failAll, releaseAll } from "./held-app.ts";
import { Held } from "./held-notes.ts";

const newNote = HtmlLocator.role("textbox", { name: "New note" });
const create = HtmlLocator.role("button", { name: "Create note" });
const createFailed = Locator.text(
  "Couldn't create the note. Check your connection, then try again."
);

const ferryFailed = HtmlLocator.role("dialog", {
  name: "Couldn't create “Ferry times”. Try again from the list.",
});

const createFerry = Effect.fn(function* (
  play: HtmlPlay.HtmlPlay<any, any, any, any>
) {
  yield* play.type(newNote, "Ferry times");
  yield* play.click(create);
});

// The note is made, but every answer that would say so is lost.
const loseFerry = Effect.fn(function* (
  play: HtmlPlay.HtmlPlay<any, any, any, any>
) {
  const held = yield* Held;
  held.holdResponses("create");
  held.holdRequests("get");
  yield* createFerry(play);
  yield* failAll(held.waiting("create"));
  yield* TestClock.adjust("5 seconds");
  held.letThrough("create", "get");
  yield* play.expect(createFailed).toExist();
});

// Settles so that a request the old page cut off no longer counts as waiting.
const go = Effect.fn(function* (url: string) {
  const router = yield* Router.Router;
  yield* router.navigate(url);
  yield* TestHost.settle;
});

const notesNamed = (title: string) =>
  Effect.gen(function* () {
    const held = yield* Held;
    return (yield* held.server.list()).notes.filter(
      (note) => note.title === title
    );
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

  it.effect("makes one note when Create is pressed over and over", () =>
    Effect.gen(function* () {
      const held = yield* Held;
      const play = yield* HtmlPlay.make(App, appProps);
      held.holdRequests("create");

      yield* createFerry(play);
      yield* play.expect(create).toHaveAttribute("aria-busy", "true");
      yield* play.click(create);
      yield* play.submit(newNote);
      assert.lengthOf(held.waiting("create"), 1);
      yield* releaseAll(held.waiting("create"));

      assert.lengthOf(yield* notesNamed("Ferry times"), 1);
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

  it.effect("makes the note after the list is left, without opening it", () =>
    Effect.gen(function* () {
      const held = yield* Held;
      const router = yield* Router.Router;
      const play = yield* HtmlPlay.make(App, appProps);
      held.holdRequests("create");

      yield* createFerry(play);
      yield* go("/notes/groceries");
      yield* releaseAll(held.waiting("create"));

      assert.lengthOf(yield* notesNamed("Ferry times"), 1);
      assert.strictEqual(router.location().url, "/notes/groceries");
      yield* go("/");
      yield* play.expect(newNote).toHaveValue("");
    })
  );

  it.effect("opens the note when the user is back on the list by then", () =>
    Effect.gen(function* () {
      const held = yield* Held;
      const router = yield* Router.Router;
      const play = yield* HtmlPlay.make(App, appProps);
      held.holdRequests("create");

      yield* createFerry(play);
      yield* go("/notes/groceries");
      yield* go("/");
      yield* play.expect(newNote).toHaveValue("Ferry times");
      yield* play.expect(create).toHaveAttribute("aria-busy", "true");
      yield* play.click(create);
      yield* releaseAll(held.waiting("create"));

      const [made, ...copies] = yield* notesNamed("Ferry times");
      assert.lengthOf(copies, 0);
      assert.strictEqual(router.location().url, `/notes/${made?.id}`);
    })
  );

  it.effect(
    "says a note wasn't made after the list is left, and keeps its title to try again",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const router = yield* Router.Router;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdRequests("create");

        yield* createFerry(play);
        yield* go("/notes/groceries");
        yield* failAll(held.waiting("create"));
        yield* play.expect(ferryFailed).toExist();
        held.letThrough("create");

        yield* go("/");
        yield* play.expect(newNote).toHaveValue("Ferry times");
        yield* play.expect(createFailed).toExist();

        yield* play.click(create);
        yield* play
          .expect(ferryFailed)
          .toHaveAttribute("data-ending-style", "");
        const [made, ...copies] = yield* notesNamed("Ferry times");
        assert.lengthOf(copies, 0);
        assert.strictEqual(router.location().url, `/notes/${made?.id}`);
      })
  );

  it.effect(
    "makes one note when a create that lost every answer is tried again after coming back",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdResponses("create");

        yield* createFerry(play);
        yield* go("/?tag=travel");
        held.holdRequests("get");
        yield* failAll(held.waiting("create"));
        yield* TestClock.adjust("5 seconds");
        held.letThrough("create", "get");

        yield* go("/");
        yield* play.expect(createFailed).toExist();
        yield* play.click(create);
        assert.lengthOf(yield* notesNamed("Ferry times"), 1);
      })
  );

  it.effect("makes a note from each list at once", () =>
    Effect.gen(function* () {
      const held = yield* Held;
      const router = yield* Router.Router;
      const play = yield* HtmlPlay.make(App, appProps);
      held.holdRequests("create");

      yield* createFerry(play);
      yield* go("/?tag=travel");
      yield* play.type(newNote, "Packing list");
      yield* play.click(create);
      assert.lengthOf(held.waiting("create"), 2);
      yield* releaseAll(held.waiting("create"));

      const [ferry] = yield* notesNamed("Ferry times");
      const [packing] = yield* notesNamed("Packing list");
      assert.isEmpty(ferry?.tags);
      assert.deepStrictEqual(packing?.tags, ["travel"]);
      assert.strictEqual(
        router.location().url,
        `/notes/${packing?.id}?tag=travel`
      );
    })
  );

  it.effect(
    "still makes one note when the list is opened again from itself before a retry",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdResponses("create");
        held.holdRequests("get");

        yield* createFerry(play);
        yield* failAll(held.waiting("create"));
        yield* TestClock.adjust("5 seconds");
        held.letThrough("create", "get");
        yield* go("/");

        yield* play.expect(createFailed).toExist();
        yield* play.click(create);
        assert.lengthOf(yield* notesNamed("Ferry times"), 1);
      })
  );

  it.effect("forgets a failure the user saw and walked away from", () =>
    Effect.gen(function* () {
      const held = yield* Held;
      const play = yield* HtmlPlay.make(App, appProps);
      held.holdRequests("create");

      yield* createFerry(play);
      yield* failAll(held.waiting("create"));
      yield* play.expect(createFailed).toExist();
      yield* go("/notes/groceries");
      yield* go("/");

      yield* play.expect(createFailed).toBeAbsent();
      yield* play.expect(newNote).toHaveValue("");
    })
  );

  it.effect(
    "makes one note when the title is typed again after leaving a failure",
    () =>
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(App, appProps);
        yield* loseFerry(play);
        yield* go("/notes/groceries");
        yield* go("/");

        yield* createFerry(play);
        assert.lengthOf(yield* notesNamed("Ferry times"), 1);
      })
  );

  it.effect(
    "makes one note when the title is typed again after making another note",
    () =>
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(App, appProps);
        yield* loseFerry(play);
        yield* play.type(newNote, "Packing list");
        yield* play.click(create);
        yield* go("/");

        yield* createFerry(play);
        assert.lengthOf(yield* notesNamed("Ferry times"), 1);
      })
  );

  it.effect(
    "makes a second note with the same title once the first has been opened",
    () =>
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(App, appProps);
        yield* loseFerry(play);
        const [made] = yield* notesNamed("Ferry times");
        yield* go(`/notes/${made?.id}`);
        yield* go("/");

        yield* createFerry(play);
        assert.lengthOf(yield* notesNamed("Ferry times"), 2);
      })
  );

  it.effect(
    "makes one note when the title is typed again after a failure and a reload",
    () =>
      Effect.gen(function* () {
        yield* Effect.scoped(
          Effect.flatMap(HtmlPlay.make(App, appProps), loseFerry)
        );

        yield* createFerry(yield* HtmlPlay.make(App, appProps));
        assert.lengthOf(yield* notesNamed("Ferry times"), 1);
      })
  );

  it.effect(
    "makes one note when the page is reloaded before the create's answer",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        held.holdResponses("create");
        yield* Effect.scoped(
          Effect.flatMap(HtmlPlay.make(App, appProps), createFerry)
        );
        held.letThrough("create");

        yield* createFerry(yield* HtmlPlay.make(App, appProps));
        assert.lengthOf(yield* notesNamed("Ferry times"), 1);
      })
  );

  it.effect(
    "makes a second note once the first has been opened by loading its page",
    () =>
      Effect.gen(function* () {
        yield* Effect.scoped(
          Effect.flatMap(HtmlPlay.make(App, appProps), loseFerry)
        );
        const [made] = yield* notesNamed("Ferry times");
        yield* go(`/notes/${made?.id}`);

        const play = yield* HtmlPlay.make(App, appProps);
        yield* go("/");
        yield* createFerry(play);
        assert.lengthOf(yield* notesNamed("Ferry times"), 2);
      })
  );

  it.effect(
    "gives the note back on a retry even when it was opened before the failure",
    () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdResponses("create");
        yield* createFerry(play);
        const [made] = yield* notesNamed("Ferry times");
        yield* go(`/notes/${made?.id}`);
        held.holdRequests("get");
        yield* failAll(held.waiting("create"));
        yield* TestClock.adjust("5 seconds");
        held.letThrough("create", "get");

        yield* go("/");
        yield* play.click(create);
        assert.lengthOf(yield* notesNamed("Ferry times"), 1);
      })
  );
});
