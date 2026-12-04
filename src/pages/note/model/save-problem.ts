import { Schema } from "effect";
import { UiSchema } from "effect/ui";

import { Note } from "#shared/api";

export const SaveProblem = UiSchema.TaggedEnum({
  Conflict: { current: Note },
  Deleted: {},
  Unavailable: { reason: Schema.String },
  Failed: {},
});
export type SaveProblem = typeof SaveProblem.Type;

export const blocksSaving = (problem: SaveProblem | null) =>
  problem !== null &&
  SaveProblem.match(problem, {
    Conflict: () => true,
    Deleted: () => true,
    Unavailable: () => false,
    Failed: () => false,
  });

export const conflictingNote = (problem: SaveProblem | null) =>
  problem === null
    ? null
    : SaveProblem.match(problem, {
        Conflict: ({ current }) => current,
        Deleted: () => null,
        Unavailable: () => null,
        Failed: () => null,
      });
