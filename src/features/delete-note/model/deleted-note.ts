import type { NotesPage } from "#shared/api";

export const withoutNote =
  (id: string) =>
  (page: NotesPage): NotesPage => ({
    ...page,
    notes: page.notes.filter((note) => note.id !== id),
  });
