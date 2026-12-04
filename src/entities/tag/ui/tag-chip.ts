import type { Html } from "effect/ui/html";

import * as stylex from "@stylexjs/stylex";
import { X } from "lucide";

import { color, focus, fontSize, radius, space } from "#shared/tokens.stylex";
import { icon, states, sx } from "#shared/ui";

import { t } from "./copy.ts";
import { TagDot } from "./tag-dot.ts";

const label = <M>(h: Html.H<M>, tag: string, color?: string | null) =>
  h.span
    .class(sx(styles.label))
    .children(typeof color === "string" && TagDot(h, color, styles.dot), tag);

export const TagChip = <M>(h: Html.H<M>, tag: string, color?: string | null) =>
  h.span.class(sx(styles.chip)).children(label(h, tag, color));

type Div<M> = ReturnType<Html.H<M>["div"]["class"]>;
type Button<M> = ReturnType<Html.H<M>["button"]["class"]>;

interface ChipParts<M> {
  readonly chip: (element: Div<M>) => Div<M>;
  readonly remove: (element: Button<M>) => Button<M>;
}

export const RemovableTag = <M>(
  h: Html.H<M>,
  tag: string,
  color: string | null,
  parts: ChipParts<M>
) =>
  parts
    .chip(h.div.class(sx(styles.chip, styles.removable)))
    .children(
      label(h, tag, color),
      parts
        .remove(
          h.button
            .attr("aria-label", t("remove", { tag }))
            .class(sx(styles.remove, states.layer, states.iconText))
        )
        .children(icon(h, X, styles.removeIcon))
    );

const styles = stylex.create({
  chip: {
    display: "inline-flex",
    alignItems: "center",
    gap: space.xs,
    height: 24,
    paddingInline: space.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.border,
    backgroundColor: color.surfaceSubtle,
    color: color.text,
    fontSize: fontSize.sm,
    maxWidth: "100%",
    lineHeight: 1,
    whiteSpace: "nowrap",
  },
  label: {
    overflow: "hidden",
    minWidth: 0,
    textOverflow: "ellipsis",
  },
  dot: {
    marginInlineEnd: space.xs,
  },
  removeIcon: {
    width: 14,
    height: 14,
  },
  removable: {
    paddingInlineEnd: 0,
  },
  remove: {
    display: "inline-grid",
    placeItems: "center",
    width: 24,
    height: 22,
    padding: 0,
    borderWidth: 0,
    borderRadius: radius.sm,
    backgroundColor: "transparent",
    fontFamily: "inherit",
    fontSize: fontSize.base,
    cursor: "pointer",
    outline: {
      default: "none",
      ":focus-visible": `${focus.width} solid ${color.focus}`,
    },
  },
});
