import { describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlCommand } from "effect/ui/html";
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing";
import { Locator } from "effect/ui/testing";

import { makeNote } from "#shared/testing";

import {
  DeleteTagPromptEvents as Events,
  DeleteTagPromptMessage as Msg,
} from "../../model/messages.ts";
import { DeleteTagPromptNoDeps } from "../delete-tag-prompt.ts";

const question = HtmlLocator.role("group", {
  name: "Delete the tag “shopping”?",
});
const confirm = HtmlLocator.role("button", { name: "Delete" });
const cancel = HtmlLocator.role("button", { name: "Cancel" });

const notes = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    makeNote({ id: `n${index}`, title: `Note ${index}`, tags: ["shopping"] })
  );

const scene = HtmlScene.make(DeleteTagPromptNoDeps, { tag: "shopping" });

describe("DeleteTagPrompt", () => {
  it.effect("takes focus, saying how many notes lose the tag", () =>
    Effect.gen(function* () {
      const s = yield* scene;
      s.loaded("notes", notes(3))
        .subscription('mounted:"shopping"', Msg.Mounted())
        .expectExact(HtmlCommand.Focus)
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(question)
        .toHaveAttribute("tabindex", "-1")
        .expect(
          Locator.text("3 notes have this tag. The notes won't be deleted.")
        )
        .toExist();
    })
  );

  it.effect("speaks of one note in the singular", () =>
    Effect.gen(function* () {
      const s = yield* scene;
      s.loaded("notes", notes(1))
        .expect(Locator.text("1 note has this tag. The note won't be deleted."))
        .toExist();
    })
  );

  it.effect("leaves the count out until the notes have loaded", () =>
    Effect.gen(function* () {
      const s = yield* scene;
      s.keepPending("notes")
        .expect(question)
        .toHaveAttribute("aria-describedby", false)
        .expect(Locator.text("this tag", { exact: false }))
        .toBeAbsent();
    })
  );

  it.effect("asks the page to close it on Cancel or Escape", () =>
    Effect.gen(function* () {
      const s = yield* scene;
      s.loaded("notes", notes(2))
        .click(cancel)
        .emitted(Events.Cancelled())
        .keydown(question, "Escape")
        .emitted(Events.Cancelled())
        .keydown(question, "Enter")
        .expectIgnored();
    })
  );

  it.effect("asks the page to delete the tag on Delete", () =>
    Effect.gen(function* () {
      const s = yield* scene;
      s.loaded("notes", notes(2))
        .click(confirm)
        .emitted(Events.Confirmed())
        .expectNone();
    })
  );
});
