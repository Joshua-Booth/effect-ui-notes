import { Option, Schema } from "effect";
import { AsyncResult } from "effect/reactivity";

import type { TagSummary } from "#shared/api";

export const TagColors = Schema.Record(
  Schema.String,
  Schema.NullOr(Schema.String)
);
export type TagColors = typeof TagColors.Type;

export const tagColors = (
  result: AsyncResult.AsyncResult<ReadonlyArray<TagSummary>, unknown>
): TagColors =>
  Object.fromEntries(
    Option.getOrElse(AsyncResult.value(result), () => []).map((tag) => [
      tag.name,
      tag.color,
    ])
  );

export const colorOf = (colors: TagColors, tag: string) =>
  Object.hasOwn(colors, tag) ? (colors[tag] ?? null) : null;
