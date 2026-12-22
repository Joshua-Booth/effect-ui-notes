import { Schema } from "effect";
import { UiSchema } from "effect/ui";

export const PinButtonMessage = UiSchema.TaggedEnum({
  Clicked: {},
  RequestedTip: {},
  ClosedTip: {},
});

export const PinButtonEvents = UiSchema.TaggedEnum({
  Toggled: { pinned: Schema.Boolean },
});
