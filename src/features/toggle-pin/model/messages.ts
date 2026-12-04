import { UiSchema } from "effect/ui";

export const PinButtonMessage = UiSchema.TaggedEnum({
  Clicked: {},
  SucceededSetPinned: {},
  FailedSetPinned: {},
  GoneSetPinned: {},
  RequestedTip: {},
  ClosedTip: {},
});
