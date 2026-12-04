import type { Elapsed } from "#shared/i18n";

export type Freshness = "fresh" | "recent" | "old";

export const freshness = (since: Elapsed | null): Freshness => {
  if (since === null || since.unit === "date") return "old";
  if (since.unit === "now" || since.unit === "minute") return "fresh";
  return "recent";
};
