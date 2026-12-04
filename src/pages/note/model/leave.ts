import { Router, UiSchema } from "effect/ui";

export const Leave = UiSchema.TaggedEnum({
  SavingFirst: { attempt: Router.Attempt },
  Asking: { attempt: Router.Attempt },
  Discarded: {},
});
export type Leave = typeof Leave.Type;

export const savingToLeave = (leave: Leave | null) =>
  leave === null
    ? null
    : Leave.match(leave, {
        SavingFirst: ({ attempt }) => attempt,
        Asking: () => null,
        Discarded: () => null,
      });

export const askingToLeave = (leave: Leave | null) =>
  leave === null
    ? null
    : Leave.match(leave, {
        SavingFirst: () => null,
        Asking: ({ attempt }) => attempt,
        Discarded: () => null,
      });

export const discarded = (leave: Leave | null) =>
  leave !== null &&
  Leave.match(leave, {
    SavingFirst: () => false,
    Asking: () => false,
    Discarded: () => true,
  });
