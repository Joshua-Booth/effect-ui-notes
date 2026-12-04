import { Schema } from "effect";
import { UiSchema } from "effect/ui";

export const DeleteTagPromptMessage = UiSchema.TaggedEnum({
  Mounted: {},
  ClickedCancel: {},
  PressedEscape: {},
  ClickedConfirm: {},
});

export const DeleteTagPromptEvents = UiSchema.TaggedEnum({
  Cancelled: {},
  Confirmed: {},
});

export const DeleteTagResult = UiSchema.TaggedEnum({
  SucceededDeleteTag: { ids: Schema.Array(Schema.String) },
  FailedDeleteTag: {},
});
export type DeleteTagResult = typeof DeleteTagResult.Type;

export const UndoDeleteTagMessage = UiSchema.TaggedEnum({
  ClickedUndo: {},
  SucceededRestoreTag: {},
  FailedRestoreTag: {},
});
