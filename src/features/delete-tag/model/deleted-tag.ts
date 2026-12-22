import type { NotesPage, NoteSummary, TagSummary } from "#shared/api";

const withoutTagOnNote = (note: NoteSummary, tag: string) =>
  note.tags.includes(tag)
    ? { ...note, tags: note.tags.filter((other) => other !== tag) }
    : note;

export const withoutTagOnNotes =
  (tag: string) =>
  (page: NotesPage, args: { readonly tag?: string | undefined }): NotesPage =>
    args.tag === tag
      ? page
      : {
          ...page,
          notes: page.notes.map((note) => withoutTagOnNote(note, tag)),
        };

export const withoutTag =
  (tag: string) =>
  (tags: ReadonlyArray<TagSummary>): ReadonlyArray<TagSummary> =>
    tags.filter((summary) => summary.name !== tag);
