import type { Html } from "effect/ui/html";

import * as stylex from "@stylexjs/stylex";

import { fontSize, space } from "#shared/tokens.stylex";
import { sx } from "#shared/ui";

import { TagDot } from "./tag-dot.ts";

export const TagLabel = <M>(
  h: Html.H<M>,
  tag: string,
  tagColor: string | null = null
) =>
  h.span.class(sx(styles.root)).children(TagDot(h, tagColor, styles.dot), tag);

const styles = stylex.create({
  root: {
    display: "inline-block",
    maxWidth: "100%",
    overflow: "hidden",
    fontSize: fontSize.sm,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  dot: {
    marginInlineEnd: space.xs,
  },
});
