import { describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing";
import { ToastProvider } from "effect/ui/kit";

import { RestoreNote } from "../../api/restore-note.ts";
import { UndoDeleteNoteMessage as Msg } from "../../model/messages.ts";
import { UndoDeleteNoteNoDeps } from "../undo-delete-note.ts";

const undo = HtmlLocator.role("button", { name: "Undo" });
const toastId = "deleted-note:groceries";

describe("UndoDeleteNote", () => {
  it.effect("keeps Undo while it can still bring the note back", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(UndoDeleteNoteNoDeps, {
        toastId,
        id: "groceries",
        deleting: false,
      });
      s.click(undo)
        .expectExact(RestoreNote)
        .expect(undo)
        .toHaveAttribute("aria-disabled", "true")
        .resolve(RestoreNote, Msg.FailedRestoreNote({ problem: "unavailable" }))
        .sent(ToastProvider, {
          _tag: "RequestedUpdate",
          id: toastId,
          description: "Couldn't bring the note back. Try again.",
          timeout: 0,
          type: "error",
        })
        .expect(undo)
        .toHaveAttribute("aria-disabled", false)
        .click(undo)
        .expectExact(RestoreNote)
        .resolve(RestoreNote, Msg.FailedRestoreNote({ problem: "gone" }))
        .sent(ToastProvider, {
          _tag: "RequestedUpdate",
          id: toastId,
          description: "This note can't be brought back.",
          timeout: 0,
          type: "error",
        })
        .expect(undo)
        .toBeAbsent();
    })
  );
});
