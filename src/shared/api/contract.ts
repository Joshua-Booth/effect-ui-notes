import { Schema, SchemaTransformation } from "effect";
import {
  HttpApi,
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiMiddleware,
  HttpApiSchema,
} from "effect/http-api";

export const noteTitleMaxLength = 120;
export const noteTagMaxLength = 32;
export const noteTagsMax = 10;

export const NoteTitle = Schema.String.check(
  Schema.isTrimmed(),
  Schema.isMinLength(1),
  Schema.isMaxLength(noteTitleMaxLength)
);

export const normalizeTag = (tag: string): string =>
  tag.replace(/\s+/g, " ").trim().toLowerCase();

export const normalizeTags = (
  tags: ReadonlyArray<string>
): ReadonlyArray<string> => Array.from(new Set(tags.map(normalizeTag))).sort();

const NoteTag = Schema.String.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(noteTagMaxLength),
  Schema.makeFilter((tag: string) => tag === normalizeTag(tag), {
    expected: "a tag that is trimmed, lowercased and single-spaced",
  })
);

const NoteTags = Schema.Array(NoteTag).check(
  Schema.isMaxLength(noteTagsMax),
  Schema.makeFilter(
    (tags: ReadonlyArray<string>) =>
      tags.every((tag, index) => index === 0 || tags[index - 1]! < tag),
    { expected: "unique tags in sorted order" }
  )
);

export const NoteDraftTag = Schema.String.check(
  Schema.makeFilter(
    (tag: string) => {
      const { length } = normalizeTag(tag);
      return length >= 1 && length <= noteTagMaxLength;
    },
    { expected: `a tag of 1 to ${noteTagMaxLength} characters` }
  )
);

const NoteDraftTags = Schema.Array(NoteDraftTag).check(
  Schema.makeFilter(
    (tags: ReadonlyArray<string>) => normalizeTags(tags).length <= noteTagsMax,
    { expected: `at most ${noteTagsMax} different tags` }
  )
);

const summaryFields = {
  id: Schema.String,
  title: NoteTitle,
  tags: NoteTags,
  pinned: Schema.Boolean,
  version: Schema.Int,
  updatedAt: Schema.DateTimeUtcFromString,
};

export const Note = Schema.Struct({
  ...summaryFields,
  body: Schema.String,
});
export type Note = typeof Note.Type;

// A note as the list shows it, with only the start of its text.
export const NoteSummary = Schema.Struct({
  ...summaryFields,
  excerpt: Schema.String,
});
export type NoteSummary = typeof NoteSummary.Type;

// Where a page of the list ends, in the list's own order, so notes added or
// deleted meanwhile never make the next page skip or repeat one.
export const NotesCursor = Schema.Struct({
  pinned: Schema.Boolean,
  updatedAt: Schema.DateTimeUtcFromString,
  id: Schema.String,
});
export type NotesCursor = typeof NotesCursor.Type;

export const NotesPage = Schema.Struct({
  notes: Schema.Array(NoteSummary),
  next: Schema.NullOr(NotesCursor),
});
export type NotesPage = typeof NotesPage.Type;

const excerptOf = (body: string) => /^\s*(.{0,200})/su.exec(body)?.[1] ?? "";

export const summarize = ({ body, ...note }: Note): NoteSummary => ({
  ...note,
  excerpt: excerptOf(body),
});

// Without case or accents, so that "kumara" finds "Kūmara". The database does
// the same to the notes it searches.
const plainText = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export const searchWords = (search: string) =>
  plainText(search)
    .split(/\s+/)
    .filter((word) => word !== "");

export const matchesSearch = (
  { title, body, tags }: Pick<Note, "title" | "body" | "tags">,
  search: string
) => {
  const text = plainText([title, body, ...tags].join(" "));
  return searchWords(search).every((word) => text.includes(word));
};

export const notesPageSize = 100;

// Needs one note more than fits, when there is one, to know that another page
// follows.
export const notesPage = (found: ReadonlyArray<Note>): NotesPage => {
  const notes = found.slice(0, notesPageSize).map(summarize);
  const last = notes.at(-1);
  return {
    notes,
    next:
      last === undefined || found.length <= notesPageSize
        ? null
        : { pinned: last.pinned, updatedAt: last.updatedAt, id: last.id },
  };
};

export const NewNote = Schema.Struct({
  id: Schema.optional(Schema.String.check(Schema.isUUID())),
  title: NoteTitle,
  tags: Schema.optional(NoteDraftTags),
});
export type NewNote = typeof NewNote.Type;

export const NoteDraft = Schema.Struct({
  title: NoteTitle,
  body: Schema.String,
  tags: NoteDraftTags,
  version: Schema.Int,
});
export type NoteDraft = typeof NoteDraft.Type;

// Either case is accepted, and decoding lowercases it, so the server only
// ever stores `#rrggbb` in lowercase.
export const TagColor = Schema.String.check(
  Schema.isPattern(/^#[0-9a-f]{6}$/i, {
    expected: "a colour written as #rrggbb",
  })
).pipe(Schema.decode(SchemaTransformation.toLowerCase()));

export const TagSummary = Schema.Struct({
  name: NoteTag,
  count: Schema.Int,
  color: Schema.NullOr(TagColor),
});
export type TagSummary = typeof TagSummary.Type;

export const StoredTagColor = Schema.Struct({
  name: NoteTag,
  color: Schema.NullOr(TagColor),
});
export type StoredTagColor = typeof StoredTagColor.Type;

// Every note with a tag, deleted ones included, as they lose it and get it
// back with the others.
export const TaggedNotes = Schema.Struct({ ids: Schema.Array(Schema.String) });
export type TaggedNotes = typeof TaggedNotes.Type;

export class NoteNotFound extends Schema.TaggedError<NoteNotFound>()(
  "NoteNotFound",
  { id: Schema.String },
  { httpApiStatus: 404 }
) {}

export class NoteConflict extends Schema.TaggedError<NoteConflict>()(
  "NoteConflict",
  { current: Note },
  { httpApiStatus: 409 }
) {}

export class TagNotFound extends Schema.TaggedError<TagNotFound>()(
  "TagNotFound",
  { tag: Schema.String },
  { httpApiStatus: 404 }
) {}

class NotesGroup extends HttpApiGroup.make("notes")
  .add(
    HttpApiEndpoint.get("list", "/", {
      query: {
        tag: Schema.optional(Schema.String),
        search: Schema.optional(Schema.String),
        after: Schema.optional(Schema.fromJsonString(NotesCursor)),
      },
      success: NotesPage,
    }),
    HttpApiEndpoint.get("get", "/:id", {
      params: { id: Schema.String },
      success: Note,
      error: NoteNotFound,
    }),
    HttpApiEndpoint.post("create", "/", {
      payload: NewNote,
      success: Note,
    }),
    HttpApiEndpoint.put("save", "/:id", {
      params: { id: Schema.String },
      payload: NoteDraft,
      success: Note,
      error: [NoteNotFound, NoteConflict],
    }),
    HttpApiEndpoint.put("setPinned", "/:id/pinned", {
      params: { id: Schema.String },
      payload: Schema.Struct({ pinned: Schema.Boolean }),
      success: Note,
      error: NoteNotFound,
    }),
    HttpApiEndpoint.delete("delete", "/:id", {
      params: { id: Schema.String },
      success: HttpApiSchema.NoContent,
      error: NoteNotFound,
    }),
    HttpApiEndpoint.post("restore", "/:id/restore", {
      params: { id: Schema.String },
      success: Note,
      error: NoteNotFound,
    })
  )
  .prefix("/notes") {}

class TagsGroup extends HttpApiGroup.make("tags")
  .add(
    HttpApiEndpoint.get("list", "/", {
      success: Schema.Array(TagSummary),
    }),
    HttpApiEndpoint.get("notes", "/:name/notes", {
      params: { name: Schema.String },
      success: TaggedNotes,
    }),
    HttpApiEndpoint.delete("delete", "/:name", {
      params: { name: Schema.String },
      success: TaggedNotes,
      error: TagNotFound,
    }),
    HttpApiEndpoint.post("restore", "/:name/restore", {
      params: { name: Schema.String },
      payload: Schema.Struct({ ids: Schema.Array(Schema.String) }),
      success: HttpApiSchema.NoContent,
    }),
    HttpApiEndpoint.put("setColor", "/:name/color", {
      params: { name: NoteDraftTag },
      payload: Schema.Struct({ color: Schema.NullOr(TagColor) }),
      success: StoredTagColor,
    })
  )
  .prefix("/tags") {}

export class NotesApi extends HttpApi.make("notes")
  .add(NotesGroup, TagsGroup)
  .middleware(HttpApiMiddleware.ProblemDetails)
  .prefix("/api") {}
