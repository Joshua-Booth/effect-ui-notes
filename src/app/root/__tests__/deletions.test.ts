import { describe, expect, it } from "vitest";

import {
  DeletedItem,
  deletionOf,
  type Deletions,
  dismissDeletion,
  isDeleting,
  noDeletions,
  offeredUndos,
  pendingDeletes,
  settleDelete,
  settleTagDelete,
  settleUndo,
  startDelete,
  startUndo,
} from "../deletions.ts";

const trip = DeletedItem.Note({ id: "trip", title: "Trip" });
const work = DeletedItem.Tag({ tag: "work", ids: ["a"] });

const started = startDelete(noDeletions, trip);
const id = started.toastId;
const deleting = started.deletions;
const dismissed = dismissDeletion(deleting, id);
const deleted = settleDelete(deleting, id, true).deletions;
const restoring = startUndo(deleted, id).deletions;

const stage = (deletions: Deletions) => deletionOf(deletions, id)?.stage;

describe("startDelete", () => {
  it("gives every delete its own toast, even of the same note", () => {
    const again = startDelete(restoring, trip);
    expect(again.toastId).not.toBe(id);
    expect(again.deletions.entries).toHaveLength(2);
  });

  it("never reuses a toast's id once its delete is forgotten", () => {
    const { deletions } = settleUndo(restoring, id, "done");
    expect(deletions.entries).toEqual([]);
    expect(startDelete(deletions, trip).toastId).not.toBe(id);
  });
});

describe("pendingDeletes", () => {
  it("hides what's on its way, with or without its toast", () => {
    const { deletions } = startDelete(deleting, work);
    expect(pendingDeletes(deletions)).toEqual({
      notes: ["trip"],
      tags: ["work"],
    });
    expect(pendingDeletes(dismissed).notes).toEqual(["trip"]);
    expect(isDeleting(dismissed, trip)).toBe(true);
    expect(isDeleting(deleting, work)).toBe(false);
  });

  it("leaves the rest to the server's own list", () => {
    for (const deletions of [deleted, restoring]) {
      expect(pendingDeletes(deletions)).toEqual({ notes: [], tags: [] });
      expect(isDeleting(deletions, trip)).toBe(false);
    }
  });
});

describe("settleDelete", () => {
  it("starts the toast's timer once the delete lands", () => {
    const step = settleDelete(deleting, id, true);
    expect(step.notice).toBe("deleted");
    expect(stage(step.deletions)).toBe("deleted");
  });

  it("says nothing more once its toast is dismissed", () => {
    expect(settleDelete(dismissed, id, true)).toEqual({
      deletions: { started: 1, entries: [] },
      notice: null,
    });
  });

  it("reports a failure, dismissed or not, and offers no Undo for it", () => {
    for (const deletions of [deleting, dismissed]) {
      expect(settleDelete(deletions, id, false)).toEqual({
        deletions: { started: 1, entries: [] },
        notice: "deleteFailed",
      });
    }
  });

  it("leaves the toast to an Undo already on its way", () => {
    for (const landed of [true, false]) {
      expect(settleDelete(restoring, id, landed)).toEqual({
        deletions: restoring,
        notice: null,
      });
    }
  });
});

describe("settleTagDelete", () => {
  const tagging = startDelete(noDeletions, work);

  it("keeps the notes the server took the tag off, for Undo", () => {
    const step = settleTagDelete(tagging.deletions, tagging.toastId, {
      tag: "work",
      ids: ["a", "b"],
    });
    expect(step.notice).toBe("deleted");
    expect(deletionOf(step.deletions, tagging.toastId)?.item).toEqual(
      DeletedItem.Tag({ tag: "work", ids: ["a", "b"] })
    );
  });

  it("says nothing when no note had the tag any more", () => {
    const step = settleTagDelete(tagging.deletions, tagging.toastId, {
      tag: "work",
      ids: [],
    });
    expect(step.notice).toBeNull();
    expect(step.deletions.entries).toEqual([]);
  });
});

describe("startUndo", () => {
  it("restores a delete that landed or is still on its way", () => {
    for (const deletions of [deleting, deleted]) {
      const step = startUndo(deletions, id);
      expect(step.notice).toBe("undoing");
      expect(offeredUndos(step.deletions)).toEqual([
        { toastId: id, pending: true },
      ]);
    }
  });

  it("ignores a press while it restores, or with nothing to undo", () => {
    for (const deletions of [restoring, dismissed, noDeletions]) {
      expect(startUndo(deletions, id)).toEqual({ deletions, notice: null });
    }
  });
});

describe("settleUndo", () => {
  it("is done once the note is back", () => {
    expect(settleUndo(restoring, id, "done")).toEqual({
      deletions: { started: 1, entries: [] },
      notice: "undone",
    });
  });

  it("offers Undo again when it failed", () => {
    const step = settleUndo(restoring, id, "failed");
    expect(step.notice).toBe("undoFailed");
    expect(offeredUndos(step.deletions)).toEqual([
      { toastId: id, pending: false },
    ]);
  });

  it("stops offering Undo for a note that no longer exists", () => {
    const step = settleUndo(restoring, id, "gone");
    expect(step.notice).toBe("undoGone");
    expect(offeredUndos(step.deletions)).toEqual([]);
  });

  it("touches only its own delete", () => {
    const again = startDelete(restoring, trip);
    const { deletions } = settleUndo(again.deletions, id, "done");
    expect(deletions.entries).toEqual([
      { toastId: again.toastId, item: trip, stage: "deleting" },
    ]);
  });
});

describe("dismissDeletion", () => {
  it("takes Undo away from a delete that landed", () => {
    expect(dismissDeletion(deleted, id).entries).toEqual([]);
  });

  it("never stops an Undo on its way", () => {
    expect(dismissDeletion(restoring, id)).toBe(restoring);
  });

  it("ignores any other toast", () => {
    expect(dismissDeletion(deleted, "pin-failed:trip")).toBe(deleted);
  });
});
