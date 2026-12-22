import type { Note } from "#shared/api";

export const withoutNote =
  (id: string) =>
  (notes: ReadonlyArray<Note>): ReadonlyArray<Note> =>
    notes.filter((note) => note.id !== id);
