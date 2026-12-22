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

export const Note = Schema.Struct({
  id: Schema.String,
  title: NoteTitle,
  body: Schema.String,
  tags: NoteTags,
  pinned: Schema.Boolean,
  version: Schema.Int,
  updatedAt: Schema.DateTimeUtcFromString,
});
export type Note = typeof Note.Type;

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

export const DeletedTag = Schema.Struct({ ids: Schema.Array(Schema.String) });
export type DeletedTag = typeof DeletedTag.Type;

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
      query: { tag: Schema.optional(Schema.String) },
      success: Schema.Array(Note),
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
    HttpApiEndpoint.delete("delete", "/:name", {
      params: { name: Schema.String },
      success: DeletedTag,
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
