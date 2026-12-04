import { Schema } from "effect";
import { UiSchema } from "effect/ui";

export const DeleteNoteResult = UiSchema.TaggedEnum({
  SucceededDeleteNote: {},
  FailedDeleteNote: {},
});

export const RestoreProblem = Schema.Literals(["unavailable", "gone"]);
export type RestoreProblem = typeof RestoreProblem.Type;

export const UndoState = Schema.Literals(["idle", "waiting", "restoring"]);
export type UndoState = typeof UndoState.Type;

export const UndoDeleteNoteMessage = UiSchema.TaggedEnum({
  ClickedUndo: {},
  FinishedDelete: {},
  SucceededRestoreNote: {},
  FailedRestoreNote: { problem: RestoreProblem },
});
