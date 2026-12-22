import { Schema } from "effect";
import { UiSchema } from "effect/ui";

export const CreateNoteFormMessage = UiSchema.TaggedEnum({
  UpdatedTitle: { title: Schema.String },
  SubmittedForm: {},
});

export const CreateNoteFormEvents = UiSchema.TaggedEnum({
  Submitted: { title: Schema.String },
});
