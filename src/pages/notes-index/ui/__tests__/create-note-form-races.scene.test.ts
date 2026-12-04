import { describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing";

import { makeNote } from "#shared/testing";

import { CreateNote } from "../../api/create-note.ts";
import {
  CreateNoteFormEvents,
  CreateNoteFormMessage as Msg,
} from "../../model/messages.ts";
import { CreateNoteFormNoDeps } from "../create-note-form.ts";

const title = HtmlLocator.role("textbox", { name: "New note" });
const create = HtmlLocator.role("button", { name: "Create note" });
const created = makeNote({ id: "n1", title: "Groceries" });

describe("CreateNoteForm under repeated clicks", () => {
  it.effect(
    "marks the button busy as soon as a click starts the create, and a second click makes no second note",
    () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(CreateNoteFormNoDeps, { tag: null });
        s.type(title, "Groceries")
          .click(create)
          .expectExact(CreateNote)
          .expect(create)
          .toHaveAttribute("aria-busy", "true")
          .expect(create)
          .toHaveAttribute("aria-disabled", "true")
          .keepPending(CreateNote)
          .click(create)
          .expectExact(CreateNote)
          .resolve(CreateNote, Msg.SucceededCreateNote({ note: created }))
          .emitted(CreateNoteFormEvents.Created({ note: created }))
          .expect(create)
          .toHaveAttribute("aria-disabled", false);
      })
  );

  it.effect(
    "marks the button busy when Enter starts the create, so Enter then a click makes one note",
    () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(CreateNoteFormNoDeps, { tag: null });
        s.type(title, "Groceries")
          .submit(title)
          .expectExact(CreateNote)
          .expect(create)
          .toHaveAttribute("aria-disabled", "true")
          .keepPending(CreateNote)
          .click(create)
          .expectExact(CreateNote)
          .resolve(CreateNote, Msg.SucceededCreateNote({ note: created }))
          .emitted(CreateNoteFormEvents.Created({ note: created }));
      })
  );
});
