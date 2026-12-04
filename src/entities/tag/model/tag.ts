import { normalizeTag, noteTagMaxLength, noteTagsMax } from "#shared/api";

export type TagProblem = "empty" | "tooLong" | "tooMany";

export const tagProblem = (
  input: string,
  tags: ReadonlyArray<string>
): TagProblem | null => {
  const tag = normalizeTag(input);

  if (tag === "") return "empty";
  if (tag.length > noteTagMaxLength) return "tooLong";
  if (!tags.includes(tag) && tags.length >= noteTagsMax) return "tooMany";
  return null;
};
