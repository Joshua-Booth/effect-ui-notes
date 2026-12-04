import { describe, expect, it } from "vitest";

import { makeNote } from "#shared/testing";

import {
  deletedNoteId,
  deletedNoteToastId,
  deleteFailed,
  deleteRunning,
  undoStep,
  withoutNote,
} from "../deleted-note.ts";

describe("deletedNoteToastId", () => {
  it("names the toast after the note, and reads the note back", () => {
    const toastId = deletedNoteToastId("groceries");
    expect(toastId).toBe("deleted-note:groceries");
    expect(deletedNoteId(toastId)).toBe("groceries");
  });
  it("keeps every character of the note's id", () => {
    expect(deletedNoteId(deletedNoteToastId("a:b c"))).toBe("a:b c");
  });
  it("ignores another toast", () => {
    expect(deletedNoteId("deleted-tag:groceries")).toBeNull();
    expect(deletedNoteId("groceries")).toBeNull();
  });
});

describe("the delete's toast", () => {
  it("is running while it's loading", () => {
    expect(deleteRunning({ type: "loading" })).toBe(true);
    expect(deleteRunning({})).toBe(false);
    expect(deleteRunning({ type: "error" })).toBe(false);
  });
  it("has failed when its title is the error", () => {
    expect(deleteFailed({ type: "error" })).toBe(true);
    expect(deleteFailed({})).toBe(false);
    expect(deleteFailed({ type: "loading" })).toBe(false);
  });
  it("hasn't failed when only an Undo did", () => {
    expect(
      deleteFailed({ type: "error", description: "Couldn't bring it back." })
    ).toBe(false);
  });
});

describe("undoStep", () => {
  it("restores at once once the delete has landed", () => {
    expect(undoStep({ undo: "idle", problem: null }, false)).toBe("restore");
    expect(undoStep({ undo: "idle", problem: "unavailable" }, false)).toBe(
      "restore"
    );
  });
  it("waits while the delete is still on its way", () => {
    expect(undoStep({ undo: "idle", problem: null }, true)).toBe("wait");
  });
  it("ignores a press while it waits or restores", () => {
    expect(undoStep({ undo: "waiting", problem: null }, true)).toBe("ignore");
    expect(undoStep({ undo: "restoring", problem: null }, false)).toBe(
      "ignore"
    );
  });
  it("ignores a press once the note is gone", () => {
    expect(undoStep({ undo: "idle", problem: "gone" }, false)).toBe("ignore");
  });
});

describe("withoutNote", () => {
  it("drops only the deleted note", () => {
    const groceries = makeNote({ id: "groceries", title: "Groceries" });
    const trip = makeNote({ id: "trip", title: "Trip" });
    expect(withoutNote("groceries")([groceries, trip])).toEqual([trip]);
    expect(withoutNote("missing")([groceries, trip])).toEqual([
      groceries,
      trip,
    ]);
  });
});
