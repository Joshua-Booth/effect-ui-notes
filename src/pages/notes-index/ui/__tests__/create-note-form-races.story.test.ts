import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlCommand } from "effect/ui/html";
import { Story } from "effect/ui/testing";

import { makeNote } from "#shared/testing";

import { CreateNote } from "../../api/create-note.ts";
import {
  CreateNoteFormEvents,
  CreateNoteFormMessage as Msg,
} from "../../model/messages.ts";
import { CreateNoteFormNoDeps } from "../create-note-form.ts";

const created = makeNote({ id: "n1", title: "Groceries" });

describe("CreateNoteForm under repeated submits", () => {
  it.effect("ignores a second submit while the first create runs", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(CreateNoteFormNoDeps, { tag: null });
      s.send(Msg.UpdatedTitle({ title: "Groceries" }))
        .send(Msg.SubmittedForm())
        .expectExact(CreateNote)
        .keepPending(CreateNote)
        .send(Msg.SubmittedForm());

      assert.lengthOf(s.pending, 1);
      s.resolve(CreateNote, Msg.SucceededCreateNote({ note: created }))
        .emitted(CreateNoteFormEvents.Created({ note: created }))
        .expectNone();
    })
  );

  it.effect(
    "won't create again from the cleared title after a create lands",
    () =>
      Effect.gen(function* () {
        const s = yield* Story.make(CreateNoteFormNoDeps, { tag: null });
        s.send(Msg.UpdatedTitle({ title: "Groceries" }))
          .send(Msg.SubmittedForm())
          .resolve(CreateNote, Msg.SucceededCreateNote({ note: created }))
          .emitted(CreateNoteFormEvents.Created({ note: created }))
          .send(Msg.SubmittedForm())
          .expectExact(HtmlCommand.Focus)
          .resolve(HtmlCommand.Focus, { found: true });
        assert.isTrue(s.model.submitted);
      })
  );

  it.effect("tries again for the same note after a create fails", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(CreateNoteFormNoDeps, { tag: null });
      s.send(Msg.UpdatedTitle({ title: "Groceries" }))
        .send(Msg.SubmittedForm())
        .resolve(
          CreateNote,
          Msg.FailedCreateNote({ id: "n1", title: "Groceries", tags: [] })
        )
        .send(Msg.SubmittedForm())
        .expectExact(
          CreateNote.make({ id: "n1", title: "Groceries", tags: [] })
        );
      assert.isFalse(s.model.failed);
      s.resolve(CreateNote, Msg.SucceededCreateNote({ note: created })).emitted(
        CreateNoteFormEvents.Created({ note: created })
      );
    })
  );

  it.effect("makes a new note when the title changed since the failure", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(CreateNoteFormNoDeps, { tag: null });
      s.send(Msg.UpdatedTitle({ title: "Groceries" }))
        .send(Msg.SubmittedForm())
        .expectExact(CreateNote)
        .keepPending(CreateNote)
        .send(Msg.UpdatedTitle({ title: "Shopping" }))
        .resolve(
          CreateNote,
          Msg.FailedCreateNote({ id: "n1", title: "Groceries", tags: [] })
        )
        .send(Msg.SubmittedForm())
        .expectExact(
          CreateNote.make({ id: null, title: "Shopping", tags: [] })
        );
      s.resolve(CreateNote, Msg.SucceededCreateNote({ note: created })).emitted(
        CreateNoteFormEvents.Created({ note: created })
      );
    })
  );
});
