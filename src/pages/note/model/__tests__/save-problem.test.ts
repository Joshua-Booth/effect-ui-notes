import { describe, expect, it } from "vitest";

import { makeNote } from "#shared/testing";

import { blocksSaving, conflictingNote, SaveProblem } from "../save-problem.ts";

const current = makeNote({ id: "n1", title: "Groceries", version: 2 });
const others = [
  SaveProblem.Deleted(),
  SaveProblem.Unavailable({ reason: "offline" }),
  SaveProblem.Failed(),
];

describe("blocksSaving", () => {
  it("blocks a save only when retrying can't work", () => {
    expect(blocksSaving(SaveProblem.Conflict({ current }))).toBe(true);
    expect(blocksSaving(SaveProblem.Deleted())).toBe(true);
    expect(blocksSaving(SaveProblem.Unavailable({ reason: "offline" }))).toBe(
      false
    );
    expect(blocksSaving(SaveProblem.Failed())).toBe(false);
    expect(blocksSaving(null)).toBe(false);
  });
});

describe("conflictingNote", () => {
  it("gives the saved copy only for a conflict", () => {
    expect(conflictingNote(SaveProblem.Conflict({ current }))).toBe(current);
    for (const problem of [...others, null]) {
      expect(conflictingNote(problem)).toBeNull();
    }
  });
});
