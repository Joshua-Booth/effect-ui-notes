import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlCommand } from "effect/ui/html";
import { Story } from "effect/ui/testing";

import { makeNote } from "#shared/testing";

import {
  DeleteTagPromptEvents as Events,
  DeleteTagPromptMessage as Msg,
} from "../../model/messages.ts";
import { DeleteTagPromptNoDeps } from "../delete-tag-prompt.ts";

const tagged = [
  makeNote({ id: "groceries", title: "Groceries", tags: ["shopping"] }),
];

const mounted = 'mounted:"shopping"';

const open = Effect.gen(function* () {
  const s = yield* Story.make(DeleteTagPromptNoDeps, { tag: "shopping" });
  s.loaded("notes", tagged)
    .subscription(mounted, Msg.Mounted())
    .expectExact(HtmlCommand.Focus)
    .resolve(HtmlCommand.Focus, { found: true });
  return s;
});

describe("DeleteTagPrompt", () => {
  it.effect("moves focus to the question when it mounts", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(DeleteTagPromptNoDeps, { tag: "shopping" });
      assert.isNull(s.model);
      assert.deepStrictEqual(s.subscriptions, [mounted]);
      s.keepPending("notes")
        .subscription(mounted, Msg.Mounted())
        .expectExact(HtmlCommand.Focus)
        .resolve(HtmlCommand.Focus, { found: true })
        .expectNone();
    })
  );

  it.effect("asks the page to close it on Cancel", () =>
    Effect.gen(function* () {
      const s = yield* open;
      s.send(Msg.ClickedCancel()).emitted(Events.Cancelled()).expectNone();
    })
  );

  it.effect("asks the page to close it on Escape", () =>
    Effect.gen(function* () {
      const s = yield* open;
      s.send(Msg.PressedEscape()).emitted(Events.Cancelled()).expectNone();
    })
  );

  it.effect("asks the page to delete the tag on Delete", () =>
    Effect.gen(function* () {
      const s = yield* open;
      s.send(Msg.ClickedConfirm()).emitted(Events.Confirmed()).expectNone();
    })
  );
});
