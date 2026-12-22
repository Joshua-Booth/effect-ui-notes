import { Schema } from "effect";
import { UiSchema } from "effect/ui";

import type { PendingDeletes } from "#pages/notes-index";

import type { SetDeletedOutcome } from "#features/delete-note";

export const DeletedItem = UiSchema.TaggedEnum({
  Note: { id: Schema.String, title: Schema.String },
  Tag: { tag: Schema.String, ids: Schema.Array(Schema.String) },
});
export type DeletedItem = typeof DeletedItem.Type;

// A delete on its way is `dismissed` once its toast is, as there's no Undo left
// to offer when it lands.
const Stage = Schema.Literals([
  "deleting",
  "dismissed",
  "deleted",
  "restoring",
]);

const Deletion = Schema.Struct({
  toastId: Schema.String,
  item: DeletedItem,
  stage: Stage,
});
type Deletion = typeof Deletion.Type;

// One entry for each delete rather than each note, so deleting a note again
// gets its own toast, which the first delete's Undo can't close.
export const Deletions = Schema.Struct({
  started: Schema.Int,
  entries: Schema.Array(Deletion),
});
export type Deletions = typeof Deletions.Type;

export const noDeletions: Deletions = { started: 0, entries: [] };

// What a delete's toast has to say next.
export type Notice =
  | "deleted"
  | "deleteFailed"
  | "undoing"
  | "undone"
  | "undoFailed"
  | "undoGone";

export interface DeletionStep {
  readonly deletions: Deletions;
  readonly notice: Notice | null;
}

const onItsWay = ({ stage }: Deletion) =>
  stage === "deleting" || stage === "dismissed";

const sameItem = (a: DeletedItem, b: DeletedItem) =>
  a._tag === "Note"
    ? b._tag === "Note" && a.id === b.id
    : b._tag === "Tag" && a.tag === b.tag;

export const isDeleting = ({ entries }: Deletions, item: DeletedItem) =>
  entries.some((entry) => onItsWay(entry) && sameItem(entry.item, item));

export const deletionOf = ({ entries }: Deletions, toastId: string) =>
  entries.find((entry) => entry.toastId === toastId);

const change = (
  { started, entries }: Deletions,
  toastId: string,
  changes: Partial<Deletion>
): Deletions => ({
  started,
  entries: entries.map((entry) =>
    entry.toastId === toastId ? { ...entry, ...changes } : entry
  ),
});

const forget = (
  { started, entries }: Deletions,
  toastId: string
): Deletions => ({
  started,
  entries: entries.filter((entry) => entry.toastId !== toastId),
});

const quiet = (deletions: Deletions): DeletionStep => ({
  deletions,
  notice: null,
});

export const startDelete = (
  { started, entries }: Deletions,
  item: DeletedItem
) => {
  const toastId = `deleted-${started + 1}`;
  const deletions: Deletions = {
    started: started + 1,
    entries: [...entries, { toastId, item, stage: "deleting" }],
  };
  return { deletions, toastId };
};

// A delete whose Undo is already on its way leaves the toast to the Undo.
export const settleDelete = (
  deletions: Deletions,
  toastId: string,
  landed: boolean
): DeletionStep => {
  const deletion = deletionOf(deletions, toastId);
  if (deletion === undefined || !onItsWay(deletion)) return quiet(deletions);
  if (!landed)
    return { deletions: forget(deletions, toastId), notice: "deleteFailed" };
  return deletion.stage === "dismissed"
    ? quiet(forget(deletions, toastId))
    : {
        deletions: change(deletions, toastId, { stage: "deleted" }),
        notice: "deleted",
      };
};

// The server names the notes it took the tag off. A tag no note had any more
// leaves nothing to undo, so it says nothing.
export const settleTagDelete = (
  deletions: Deletions,
  toastId: string,
  { tag, ids }: { readonly tag: string; readonly ids: ReadonlyArray<string> }
): DeletionStep =>
  ids.length === 0
    ? quiet(forget(deletions, toastId))
    : settleDelete(
        change(deletions, toastId, { item: DeletedItem.Tag({ tag, ids }) }),
        toastId,
        true
      );

export const startUndo = (
  deletions: Deletions,
  toastId: string
): DeletionStep => {
  const stage = deletionOf(deletions, toastId)?.stage;
  return stage === "deleting" || stage === "deleted"
    ? {
        deletions: change(deletions, toastId, { stage: "restoring" }),
        notice: "undoing",
      }
    : quiet(deletions);
};

export const settleUndo = (
  deletions: Deletions,
  toastId: string,
  outcome: SetDeletedOutcome
): DeletionStep => {
  switch (outcome) {
    case "done":
      return { deletions: forget(deletions, toastId), notice: "undone" };
    case "gone":
      return { deletions: forget(deletions, toastId), notice: "undoGone" };
    case "failed":
      return {
        deletions: change(deletions, toastId, { stage: "deleted" }),
        notice: "undoFailed",
      };
  }
};

// Dismissing a toast takes its Undo away, but never stops one on its way.
export const dismissDeletion = (
  deletions: Deletions,
  toastId: string
): Deletions => {
  const stage = deletionOf(deletions, toastId)?.stage;
  if (stage === "deleting")
    return change(deletions, toastId, { stage: "dismissed" });
  return stage === "deleted" ? forget(deletions, toastId) : deletions;
};

export const pendingDeletes = ({ entries }: Deletions): PendingDeletes => {
  const items = entries.filter(onItsWay).map((entry) => entry.item);
  return {
    notes: items.flatMap((item) => (item._tag === "Note" ? [item.id] : [])),
    tags: items.flatMap((item) => (item._tag === "Tag" ? [item.tag] : [])),
  };
};

export const OfferedUndo = Schema.Struct({
  toastId: Schema.String,
  pending: Schema.Boolean,
});
export type OfferedUndo = typeof OfferedUndo.Type;

export const offeredUndos = ({
  entries,
}: Deletions): ReadonlyArray<OfferedUndo> =>
  entries.map(({ toastId, stage }) => ({
    toastId,
    pending: stage === "restoring",
  }));
