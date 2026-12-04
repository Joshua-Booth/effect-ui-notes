import { tagProblem } from "#entities/tag";

import { normalizeTag, noteTagsMax } from "#shared/api";

export interface TagSuggestion {
  readonly tag: string;
  readonly isNew: boolean;
}

export type TagListNote = "hint" | "full";

const closeness = (tag: string, text: string) => (tag.startsWith(text) ? 0 : 1);

const matching = (
  known: ReadonlyArray<string>,
  chosen: ReadonlyArray<string>,
  text: string
) =>
  known
    .filter((tag) => !chosen.includes(tag) && tag.includes(text))
    .sort(
      (a, b) => closeness(a, text) - closeness(b, text) || a.localeCompare(b)
    );

const isNewTag = (
  known: ReadonlyArray<string>,
  chosen: ReadonlyArray<string>,
  input: string
) => {
  const tag = normalizeTag(input);
  return (
    !known.includes(tag) &&
    !chosen.includes(tag) &&
    tagProblem(input, chosen) === null
  );
};

export const tagSuggestions = (
  known: ReadonlyArray<string>,
  chosen: ReadonlyArray<string>,
  input: string
): ReadonlyArray<TagSuggestion> => {
  if (chosen.length >= noteTagsMax) return [];
  const text = normalizeTag(input);
  const existing = matching(known, chosen, text).map((tag) => ({
    tag,
    isNew: false,
  }));
  return isNewTag(known, chosen, input)
    ? [...existing, { tag: text, isNew: true }]
    : existing;
};

export const tagListNote = (
  chosen: ReadonlyArray<string>,
  input: string
): TagListNote | null => {
  if (normalizeTag(input) !== "") return null;
  return chosen.length >= noteTagsMax ? "full" : "hint";
};
