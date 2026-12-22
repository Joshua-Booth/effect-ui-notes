import { Schema } from "effect";

import type { NoteSummary } from "#shared/api";

export const PendingDeletes = Schema.Struct({
  notes: Schema.Array(Schema.String),
  tags: Schema.Array(Schema.String),
});
export type PendingDeletes = typeof PendingDeletes.Type;

const withoutTags = (note: NoteSummary, tags: ReadonlyArray<string>) =>
  note.tags.some((tag) => tags.includes(tag))
    ? { ...note, tags: note.tags.filter((tag) => !tags.includes(tag)) }
    : note;

// A delete's optimistic patch only reaches a list that was already loaded, so
// a list that loads while deletes still run leaves out what they remove here.
export const withoutPending = (
  notes: ReadonlyArray<NoteSummary>,
  pending: PendingDeletes
) =>
  notes
    .filter((note) => !pending.notes.includes(note.id))
    .map((note) => withoutTags(note, pending.tags));
