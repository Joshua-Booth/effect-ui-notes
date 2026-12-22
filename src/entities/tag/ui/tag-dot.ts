import type { Html } from "effect/ui/html";

import * as stylex from "@stylexjs/stylex";

import { color } from "#shared/tokens.stylex";
import { sx } from "#shared/ui";

type Extra = ReadonlyArray<stylex.StyleXStyles | false>;

// The tag's name carries the meaning, so the dot is decoration and is hidden
// from screen readers. Never fill a chip with the colour instead: any hex
// has to work on all four themes without touching the text's contrast.
//
// Draw it inline, inside the span that holds the name, so it sits on the
// baseline like a letter. It's taller than the lowercase letters, so
// centring it on them (`vertical-align: middle`) leaves it hanging below the
// line, and centring it in a flex row leaves it high.
export const TagDot = <M>(
  h: Html.H<M>,
  tagColor: string | null,
  ...extra: Extra
) =>
  h.span
    .attr("aria-hidden", "true")
    .class(sx(styles.dot, tagColor === null && styles.plain, ...extra))
    .style({ backgroundColor: tagColor });

const forcedColors = "@media (forced-colors: active)";

const styles = stylex.create({
  dot: {
    display: "inline-block",
    flexShrink: 0,
    boxSizing: "border-box",
    verticalAlign: "baseline",
    width: 8,
    height: 8,
    borderRadius: "50%",
    // A ring in the text's own colour, so a white dot shows on a light
    // surface and a black one on a dark surface.
    boxShadow:
      "inset 0 0 0 1px color-mix(in srgb, currentColor 30%, transparent)",
    borderStyle: "solid",
    borderColor: "CanvasText",
    borderWidth: { default: 0, [forcedColors]: 1 },
  },
  plain: {
    backgroundColor: color.textMuted,
    boxShadow: "none",
    opacity: 0.6,
  },
});
