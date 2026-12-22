import { Schema } from "effect";

export const CreateAttempt = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  tags: Schema.Array(Schema.String),
});
export type CreateAttempt = typeof CreateAttempt.Type;

// A create that looked failed may still have landed. Asking for the same note
// under the same id gets that one back instead of making a second.
export const retriedId = (
  failed: CreateAttempt | null,
  { title, tags }: Pick<CreateAttempt, "title" | "tags">
) =>
  failed !== null &&
  failed.title === title &&
  failed.tags.length === tags.length &&
  failed.tags.every((tag, index) => tag === tags[index])
    ? failed.id
    : null;
