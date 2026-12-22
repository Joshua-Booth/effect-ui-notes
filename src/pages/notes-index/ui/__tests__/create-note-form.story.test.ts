import { assert, describe, it } from "@effect/vitest";
import { DateTime, Effect } from "effect";
import { HtmlCommand } from "effect/ui/html";
import { Story } from "effect/ui/testing";

import { CreateNote } from "../../api/create-note.ts";
import {
  CreateNoteFormEvents,
  CreateNoteFormMessage as Msg,
} from "../../model/messages.ts";
import { CreateNoteFormNoDeps } from "../create-note-form.ts";

const created = {
  id: "n1",
  title: "Groceries",
  body: "",
  tags: [],
  pinned: false,
  version: 1,
  updatedAt: DateTime.makeUnsafe("2026-12-01T09:00:00Z"),
};

const ferryTimes = { ...created, title: "Ferry times", tags: ["travel"] };

describe("CreateNoteForm", () => {
  it.effect("creates a note with the trimmed title and tells its parent", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(CreateNoteFormNoDeps, { tag: null });
      s.send(Msg.UpdatedTitle({ title: " Groceries " }))
        .send(Msg.SubmittedForm())
        .expectExact(
          CreateNote.make({ id: null, title: "Groceries", tags: [] })
        )
        .resolve(CreateNote, Msg.SucceededCreateNote({ note: created }))
        .emitted(CreateNoteFormEvents.Created({ note: created }));
      assert.strictEqual(s.model.title, "");
    })
  );

  it.effect("gives a note made inside a tag that tag", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(CreateNoteFormNoDeps, { tag: "travel" });
      s.send(Msg.UpdatedTitle({ title: "Ferry times" }))
        .send(Msg.SubmittedForm())
        .expectExact(
          CreateNote.make({ id: null, title: "Ferry times", tags: ["travel"] })
        )
        .resolve(CreateNote, Msg.SucceededCreateNote({ note: ferryTimes }))
        .emitted(CreateNoteFormEvents.Created({ note: ferryTimes }));
    })
  );

  it.effect(
    "asks for a title instead of creating an empty note, and takes focus to it",
    () =>
      Effect.gen(function* () {
        const s = yield* Story.make(CreateNoteFormNoDeps, { tag: null });
        s.send(Msg.SubmittedForm())
          .expectExact(HtmlCommand.Focus)
          .resolve(HtmlCommand.Focus, { found: true });
        assert.isTrue(s.model.submitted);
        assert.strictEqual(s.model.refusals, 1);
      })
  );

  it.effect("counts every refused submit, so the field shakes each time", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(CreateNoteFormNoDeps, { tag: null });
      s.send(Msg.SubmittedForm())
        .resolve(HtmlCommand.Focus, { found: true })
        .send(Msg.SubmittedForm())
        .resolve(HtmlCommand.Focus, { found: true })
        .expectNone();
      assert.strictEqual(s.model.refusals, 2);
    })
  );

  it.effect("keeps the title when the server can't be reached", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(CreateNoteFormNoDeps, { tag: null });
      s.send(Msg.UpdatedTitle({ title: "Groceries" }))
        .send(Msg.SubmittedForm())
        .expectExact(CreateNote)
        .resolve(
          CreateNote,
          Msg.FailedCreateNote({ id: "n1", title: "Groceries", tags: [] })
        );
      assert.isTrue(s.model.failed);
      assert.strictEqual(s.model.title, "Groceries");
    })
  );
});
