import { Schema } from "effect";
import { UiSchema } from "effect/ui";

import { Note } from "#shared/api";

import { CreateAttempt } from "./create-attempt.ts";

export const CreateNoteFormMessage = UiSchema.TaggedEnum({
  UpdatedTitle: { title: Schema.String },
  SubmittedForm: {},
  SucceededCreateNote: { note: Note },
  FailedCreateNote: CreateAttempt.fields,
});

export const CreateNoteFormEvents = UiSchema.TaggedEnum({
  Created: { note: Note },
});
