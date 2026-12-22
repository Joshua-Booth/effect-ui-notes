import { normalizeTag, type TagSummary } from "#shared/api";

export const withTagColor = (tag: string, color: string | null) => {
  const name = normalizeTag(tag);
  return (tags: ReadonlyArray<TagSummary>): ReadonlyArray<TagSummary> =>
    tags.map((summary) =>
      summary.name === name ? { ...summary, color } : summary
    );
};

// The server keeps colours in lowercase.
export const hasTagColor = (
  tags: ReadonlyArray<TagSummary>,
  tag: string,
  color: string | null
) => {
  const name = normalizeTag(tag);
  const saved = color?.toLowerCase() ?? null;
  return tags.some(
    (summary) => summary.name === name && summary.color === saved
  );
};
