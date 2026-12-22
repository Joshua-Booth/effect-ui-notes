import { Schema } from "effect";
import { UiSchema } from "effect/ui";

import { Note } from "#shared/api";

export const CreateNoteResult = UiSchema.TaggedEnum({
  SucceededCreateNote: { note: Note },
  FailedCreateNote: { id: Schema.String },
});
