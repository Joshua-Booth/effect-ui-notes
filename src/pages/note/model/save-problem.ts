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

// A deleted note may have been brought back since, so only a conflict has to be
// settled before the next save.
export const blocksSaving = (problem: SaveProblem | null) =>
  problem !== null &&
  SaveProblem.match(problem, {
    Conflict: () => true,
    Deleted: () => false,
    Unavailable: () => false,
    Failed: () => false,
  });

// The server didn't say what became of the save, so it may hold it.
export const mayHaveLanded = (problem: SaveProblem) =>
  SaveProblem.match(problem, {
    Conflict: () => false,
    Deleted: () => false,
    Unavailable: () => true,
    Failed: () => true,
  });

// Going back online won't get this save through by itself.
export const needsTheUser = (problem: SaveProblem | null) =>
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
