import type { Html } from "effect/ui/html";

import * as stylex from "@stylexjs/stylex";
import { ChevronRight } from "lucide";

import { icon } from "./icon.ts";
import { sx } from "./sx.ts";
import {
  color,
  focus,
  fontSize,
  lineHeight,
  radius,
  space,
} from "./tokens.stylex.ts";

interface Crumb {
  readonly label: string;
  readonly href: string;
}

const crumbItem = <M>(h: Html.H<M>, crumb: Crumb) =>
  h.li
    .key(`crumb:${crumb.href}`)
    .class(sx(styles.item))
    .children(
      h.a.attr("href", crumb.href).class(sx(styles.link)).children(crumb.label),
      icon(h, ChevronRight, styles.separator)
    );

const currentItem = <M>(h: Html.H<M>, label: string) =>
  h.li
    .key("crumb:current")
    .class(sx(styles.item, styles.currentItem))
    .children(
      h.span
        .attr("aria-current", "page")
        .class(sx(styles.current))
        .children(label)
    );

export const Breadcrumbs = <M>(
  h: Html.H<M>,
  options: {
    readonly label: string;
    readonly trail: ReadonlyArray<Crumb>;
    readonly current: string;
  }
) =>
  h.nav
    .attr("aria-label", options.label)
    .class(sx(styles.root))
    .children(
      h.ol
        .class(sx(styles.list))
        .children(
          ...options.trail.map((crumb) => crumbItem(h, crumb)),
          currentItem(h, options.current)
        )
    );

const styles = stylex.create({
  root: {
    minWidth: 0,
  },
  list: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: space.xs,
    margin: 0,
    padding: 0,
    listStyle: "none",
    fontSize: fontSize.sm,
    lineHeight: lineHeight.sm,
  },
  item: {
    display: "flex",
    alignItems: "center",
    gap: space.xs,
    minWidth: 0,
  },
  currentItem: {
    flexShrink: 1,
  },
  link: {
    color: { default: color.textMuted, ":hover": color.text },
    textDecoration: { default: "none", ":hover": "underline" },
    textUnderlineOffset: 3,
    borderRadius: radius.sm,
    outline: {
      default: "none",
      ":focus-visible": `${focus.width} solid ${color.focus}`,
    },
    outlineOffset: 2,
  },
  separator: {
    width: 14,
    height: 14,
    color: color.textMuted,
    transform: { default: null, ":dir(rtl)": "scaleX(-1)" },
  },
  current: {
    overflow: "hidden",
    color: color.text,
    fontWeight: 500,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
});
