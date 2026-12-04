import { UiSchema } from "effect/ui";

export const SetTagColorResult = UiSchema.TaggedEnum({
  SucceededSetTagColor: {},
  FailedSetTagColor: {},
});
