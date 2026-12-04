import { normalizeTag, type TagSummary } from "#shared/api";

export const withTagColor = (tag: string, color: string | null) => {
  const name = normalizeTag(tag);
  return (tags: ReadonlyArray<TagSummary>): ReadonlyArray<TagSummary> =>
    tags.map((summary) =>
      summary.name === name ? { ...summary, color } : summary
    );
};
