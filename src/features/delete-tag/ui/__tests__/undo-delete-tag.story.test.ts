import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { ToastProvider } from "effect/ui/kit";
import { Story } from "effect/ui/testing";

import { RestoreTag } from "../../api/restore-tag.ts";
import { UndoDeleteTagMessage as Msg } from "../../model/messages.ts";
import { UndoDeleteTagNoDeps } from "../undo-delete-tag.ts";

const deleted = { tag: "shopping", ids: ["groceries", "list"] };
const toastId = "deleted-tag:x";
const props = { toastId, deleted };

describe("UndoDeleteTag", () => {
  it.effect("puts the tag back on its notes, then closes the toast", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(UndoDeleteTagNoDeps, props);
      s.send(Msg.ClickedUndo()).expectExact(RestoreTag.make(deleted));
      assert.isTrue(s.model.restoring);

      s.keepPending(RestoreTag).send(Msg.ClickedUndo());
      s.resolve(RestoreTag, Msg.SucceededRestoreTag())
        .sent(ToastProvider, { _tag: "RequestedClose", id: toastId })
        .expectNone();
    })
  );

  it.effect("says so in the toast, keeps it up and lets you try again", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(UndoDeleteTagNoDeps, props);
      s.send(Msg.ClickedUndo())
        .expectExact(RestoreTag)
        .resolve(RestoreTag, Msg.FailedRestoreTag())
        .sent(ToastProvider, {
          _tag: "RequestedUpdate",
          id: toastId,
          description: "Couldn't put the tag back. Try again.",
          timeout: 0,
          type: "error",
        });
      assert.isFalse(s.model.restoring);

      s.send(Msg.ClickedUndo())
        .expectExact(RestoreTag)
        .resolve(RestoreTag, Msg.SucceededRestoreTag())
        .sent(ToastProvider, { _tag: "RequestedClose", id: toastId });
    })
  );
});
