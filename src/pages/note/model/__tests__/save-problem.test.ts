import { describe, expect, it } from "vitest";

import { makeNote } from "#shared/testing";

import {
  blocksSaving,
  conflictingNote,
  mayHaveLanded,
  needsTheUser,
  SaveProblem,
} from "../save-problem.ts";

const current = makeNote({ id: "n1", title: "Groceries", version: 2 });
const others = [
  SaveProblem.Deleted(),
  SaveProblem.Unavailable({ reason: "offline" }),
  SaveProblem.Failed(),
];

describe("blocksSaving", () => {
  it("blocks a save only until a conflict is settled", () => {
    expect(blocksSaving(SaveProblem.Conflict({ current }))).toBe(true);
    expect(blocksSaving(SaveProblem.Deleted())).toBe(false);
    expect(blocksSaving(SaveProblem.Unavailable({ reason: "offline" }))).toBe(
      false
    );
    expect(blocksSaving(SaveProblem.Failed())).toBe(false);
    expect(blocksSaving(null)).toBe(false);
  });
});

describe("mayHaveLanded", () => {
  it("is false only when the server said it refused the save", () => {
    expect(mayHaveLanded(SaveProblem.Conflict({ current }))).toBe(false);
    expect(others.map(mayHaveLanded)).toEqual([false, true, true]);
  });
});

describe("needsTheUser", () => {
  it("is true for what a reconnect can't fix", () => {
    expect(needsTheUser(SaveProblem.Conflict({ current }))).toBe(true);
    expect(others.map(needsTheUser)).toEqual([true, false, false]);
    expect(needsTheUser(null)).toBe(false);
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
