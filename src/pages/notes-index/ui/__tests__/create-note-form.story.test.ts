import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlCommand } from "effect/ui/html";
import { Story } from "effect/ui/testing";

import {
  CreateNoteFormEvents,
  CreateNoteFormMessage as Msg,
} from "../../model/messages.ts";
import { CreateNoteForm } from "../create-note-form.ts";

const start = Story.make(CreateNoteForm, { creation: null });

describe("CreateNoteForm", () => {
  it.effect("asks for a note with the trimmed title, and keeps the title", () =>
    Effect.gen(function* () {
      const s = yield* start;
      s.send(Msg.UpdatedTitle({ title: " Groceries " }))
        .send(Msg.SubmittedForm())
        .emitted(CreateNoteFormEvents.Submitted({ title: "Groceries" }));
      assert.strictEqual(s.model.title, " Groceries ");
    })
  );

  it.effect(
    "asks for a title instead of creating an empty note, and takes focus to it",
    () =>
      Effect.gen(function* () {
        const s = yield* start;
        s.send(Msg.SubmittedForm())
          .expectExact(HtmlCommand.Focus)
          .resolve(HtmlCommand.Focus, { found: true });
        assert.isTrue(s.model.submitted);
        assert.strictEqual(s.model.refusals, 1);
      })
  );

  it.effect("counts every refused submit, so the field shakes each time", () =>
    Effect.gen(function* () {
      const s = yield* start;
      s.send(Msg.SubmittedForm())
        .resolve(HtmlCommand.Focus, { found: true })
        .send(Msg.SubmittedForm())
        .resolve(HtmlCommand.Focus, { found: true })
        .expectNone();
      assert.strictEqual(s.model.refusals, 2);
    })
  );
});
