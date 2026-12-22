import { Schema } from "effect";
import { Router, UiSchema } from "effect/ui";

import { Note, NoteDraft } from "#shared/api";

import { SaveProblem } from "./save-problem.ts";

export const NoteEditorMessage = UiSchema.TaggedEnum({
  UpdatedTitle: { title: Schema.String },
  UpdatedBody: { body: Schema.String },
  UpdatedTagInput: { value: Schema.String },
  SubmittedTag: {},
  PickedTags: { tags: Schema.Array(Schema.String) },
  ToggledTagList: { open: Schema.Boolean },
  RequestedSave: {},
  SucceededSaveNote: { note: Note },
  FailedSaveNote: { draft: NoteDraft, problem: SaveProblem },
  ClickedKeepMine: {},
  ClickedTakeTheirs: {},
  AttemptedLeave: { attempt: Router.Attempt },
  ClickedStay: {},
  ClickedLeaveWithoutSaving: {},
  ReceivedNote: { note: Note },
  ChangedConnectivity: { online: Schema.Boolean },
});
export type NoteEditorMessage = typeof NoteEditorMessage.Type;
