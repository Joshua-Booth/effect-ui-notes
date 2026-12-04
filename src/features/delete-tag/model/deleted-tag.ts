import { Option, Schema } from "effect";

import type { Note, TagSummary } from "#shared/api";

export const DeletedTag = Schema.Struct({
  tag: Schema.String,
  ids: Schema.Array(Schema.String),
});
export type DeletedTag = typeof DeletedTag.Type;

const toastPrefix = "deleted-tag:";
const DeletedTagJson = Schema.fromJsonString(DeletedTag);
const encode = Schema.encodeSync(DeletedTagJson);
const decode = Schema.decodeUnknownOption(DeletedTagJson);

export const deletedTagToastId = (deleted: DeletedTag): string =>
  `${toastPrefix}${encode(deleted)}`;

export const deletedTagOf = (toastId: string): DeletedTag | null =>
  toastId.startsWith(toastPrefix)
    ? Option.getOrNull(decode(toastId.slice(toastPrefix.length)))
    : null;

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
