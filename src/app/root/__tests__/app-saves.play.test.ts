import { assert, layer } from "@effect/vitest";
import { Effect } from "effect";
import { TestClock } from "effect/testing";
import { Router } from "effect/ui";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { Locator, TestHost } from "effect/ui/testing";

import { App, appProps } from "../app.ts";
import {
  appAt,
  body,
  failAll,
  releaseAll,
  rowLink,
  save,
  status,
} from "./held-app.ts";
import { Held } from "./held-notes.ts";

const alert = HtmlLocator.role("alert");
const tryAgain = HtmlLocator.role("button", { name: "Try again" });

const readOnlyPreview = Locator.attr("inert");

const saved = Effect.gen(function* () {
  const held = yield* Held;
  return yield* held.server.get("groceries");
});

layer(appAt("/notes/groceries"), { buildPerTest: true })(
  "App saves that go wrong",
  (it) => {
    it.effect(
      "knows its own save when only the answer was lost, once the note reloads",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          const play = yield* HtmlPlay.make(App, appProps);
          held.holdResponses("save");

          yield* play.type(body, "Oat milk");
          yield* play.click(save);
          yield* failAll(held.waiting("save"));

          yield* play.expect(status).toHaveText("All changes saved");
          yield* play.expect(alert).toBeAbsent();
          assert.strictEqual((yield* saved).body, "Oat milk");
        })
    );

    it.effect("knows its own save when the user tries again first", () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdResponses("save");
        held.holdRequests("get");

        yield* play.type(body, "Oat milk");
        yield* play.click(save);
        yield* failAll(held.waiting("save"));
        held.letThrough("save");
        yield* play.click(tryAgain);

        yield* play.expect(status).toHaveText("All changes saved");
        yield* play.expect(alert).toBeAbsent();
        assert.strictEqual((yield* saved).version, 2);
      })
    );

    it.effect("leaves when the save on the way out only lost its answer", () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const router = yield* Router.Router;
        const play = yield* HtmlPlay.make(App, appProps);
        held.holdResponses("save");

        yield* play.type(body, "Oat milk");
        assert.strictEqual(yield* router.navigate("/"), "blocked");
        yield* TestHost.settle;
        yield* failAll(held.waiting("save"));

        assert.strictEqual(router.location().url, "/");
        assert.strictEqual((yield* saved).body, "Oat milk");
      })
    );

    it.effect("saves a note that was deleted and then brought back", () =>
      Effect.gen(function* () {
        const held = yield* Held;
        const play = yield* HtmlPlay.make(App, appProps);
        yield* play.type(body, "Oat milk");
        yield* held.server.delete("groceries");
        held.holdRequests("get");
        yield* play.click(save);
        yield* play.expect(status).toHaveText("Not saved");
        yield* TestClock.adjust("10 seconds");
        yield* play.expect(status).toHaveText("Not saved");

        yield* held.server.restore("groceries");
        yield* play.click(tryAgain);
        yield* play.expect(status).toHaveText("All changes saved");
        assert.strictEqual((yield* saved).body, "Oat milk");
      })
    );

    it.effect(
      "never edits the list's cut-off text when another window saved a longer one",
      () =>
        Effect.gen(function* () {
          const held = yield* Held;
          const router = yield* Router.Router;
          const play = yield* HtmlPlay.make(App, appProps);
          const longText = "Oat milk. ".repeat(100);
          const { title, tags, version } = yield* saved;
          yield* held.server.save("groceries", {
            title,
            tags,
            version,
            body: longText,
          });
          yield* router.navigate("/");
          yield* TestHost.settle;

          held.holdRequests("get");
          yield* play.click(rowLink("Groceries"));
          yield* router.navigate("/notes/groceries");
          yield* TestHost.settle;
          yield* play.expect(readOnlyPreview).toExist();
          yield* releaseAll(held.waiting("get"));

          yield* play.expect(body).toHaveValue(longText);
          yield* play.type(body, `${longText}Eggs.`);
          yield* play.click(save);
          assert.strictEqual((yield* saved).body, `${longText}Eggs.`);
        })
    );
  }
);
