import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { ToastProvider } from "effect/ui/kit";
import { Story } from "effect/ui/testing";

import { RestoreNote } from "../../api/restore-note.ts";
import { UndoDeleteNoteMessage as Msg } from "../../model/messages.ts";
import { UndoDeleteNoteNoDeps } from "../undo-delete-note.ts";

const toastId = "deleted-note:groceries";
const props = { toastId, id: "groceries", deleting: false };

describe("UndoDeleteNote", () => {
  it.effect("restores the note, then closes its toast", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(UndoDeleteNoteNoDeps, props);
      s.send(Msg.ClickedUndo()).expectExact(
        RestoreNote.make({ id: "groceries" })
      );
      assert.strictEqual(s.model.undo, "restoring");

      s.keepPending(RestoreNote).send(Msg.ClickedUndo());
      s.resolve(RestoreNote, Msg.SucceededRestoreNote())
        .sent(ToastProvider, { _tag: "RequestedClose", id: toastId })
        .expectNone();
    })
  );

  it.effect("says so in the toast, keeps it up and lets you try again", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(UndoDeleteNoteNoDeps, props);
      s.send(Msg.ClickedUndo())
        .expectExact(RestoreNote)
        .resolve(RestoreNote, Msg.FailedRestoreNote({ problem: "unavailable" }))
        .sent(ToastProvider, {
          _tag: "RequestedUpdate",
          id: toastId,
          description: "Couldn't bring the note back. Try again.",
          timeout: 0,
          type: "error",
        });
      assert.deepStrictEqual(s.model, {
        undo: "idle",
        problem: "unavailable",
      });

      s.send(Msg.ClickedUndo()).expectExact(RestoreNote);
      s.resolve(RestoreNote, Msg.SucceededRestoreNote()).sent(ToastProvider, {
        _tag: "RequestedClose",
        id: toastId,
      });
    })
  );

  it.effect(
    "waits for a delete still on its way before bringing the note back",
    () =>
      Effect.gen(function* () {
        const s = yield* Story.make(UndoDeleteNoteNoDeps, {
          ...props,
          deleting: true,
        });
        s.send(Msg.ClickedUndo()).expectNone();
        assert.strictEqual(s.model.undo, "waiting");
        assert.deepStrictEqual(s.subscriptions, []);
        s.send(Msg.ClickedUndo()).expectNone();

        s.props(props);
        assert.deepStrictEqual(s.subscriptions, ['deleted:"groceries"']);
        s.subscription('deleted:"groceries"', Msg.FinishedDelete()).expectExact(
          RestoreNote.make({ id: "groceries" })
        );
        assert.strictEqual(s.model.undo, "restoring");
        assert.deepStrictEqual(s.subscriptions, []);
        s.keepPending(RestoreNote).send(Msg.FinishedDelete());
        s.resolve(RestoreNote, Msg.SucceededRestoreNote()).sent(ToastProvider, {
          _tag: "RequestedClose",
          id: toastId,
        });
      })
  );

  it.effect("stops offering undo for a note that no longer exists", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(UndoDeleteNoteNoDeps, props);
      s.send(Msg.ClickedUndo())
        .expectExact(RestoreNote)
        .resolve(RestoreNote, Msg.FailedRestoreNote({ problem: "gone" }))
        .sent(ToastProvider, {
          _tag: "RequestedUpdate",
          id: toastId,
          description: "This note can't be brought back.",
          timeout: 0,
          type: "error",
        });
      s.send(Msg.ClickedUndo()).expectNone();
    })
  );
});
