import type { Note, TagSummary } from "#shared/api";

export const withoutTagOnNotes =
  (tag: string) =>
  (
    notes: ReadonlyArray<Note>,
    args: { readonly tag?: string | undefined }
  ): ReadonlyArray<Note> =>
    args.tag === tag
      ? notes
      : notes.map((note) =>
          note.tags.includes(tag)
            ? { ...note, tags: note.tags.filter((other) => other !== tag) }
            : note
        );

export const withoutTag =
  (tag: string) =>
  (tags: ReadonlyArray<TagSummary>): ReadonlyArray<TagSummary> =>
    tags.filter((summary) => summary.name !== tag);
