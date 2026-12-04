import { Schema } from "effect";
import { UiSchema } from "effect/ui";

import { Note } from "#shared/api";

export const CreateNoteFormMessage = UiSchema.TaggedEnum({
  UpdatedTitle: { title: Schema.String },
  SubmittedForm: {},
  SucceededCreateNote: { note: Note },
  FailedCreateNote: {},
});

export const CreateNoteFormEvents = UiSchema.TaggedEnum({
  Created: { note: Note },
});
