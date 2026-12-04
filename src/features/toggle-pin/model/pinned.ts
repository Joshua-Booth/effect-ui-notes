import { DateTime } from "effect";

import type { Note } from "#shared/api";

const serverOrder = (a: Note, b: Note) =>
  Number(b.pinned) - Number(a.pinned) ||
  DateTime.Order(b.updatedAt, a.updatedAt) ||
  (a.id < b.id ? -1 : Number(a.id > b.id));

export const withPinned =
  (id: string, pinned: boolean) =>
  (notes: ReadonlyArray<Note>): ReadonlyArray<Note> =>
    notes
      .map((note) => (note.id === id ? { ...note, pinned } : note))
      .sort(serverOrder);
