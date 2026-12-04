import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import * as stylex from "@stylexjs/stylex";

import { sidebarShell } from "./markers.stylex.ts";
import { sx } from "./sx.ts";
import { space } from "./tokens.stylex.ts";

const wide = "@media (min-width: 721px)";
const reducedMotion = "@media (prefers-reduced-motion: reduce)";

export const sidebarId = "sidebar";

export const SidebarLayout = <M, R>(
  h: Html.H<M>,
  slots: {
    readonly sidebar: View.Content<M, R>;
    readonly main: View.Children<M, R>;
  }
) =>
  h.div.class(sx(styles.layout)).children(
    h.aside
      .attr("id", sidebarId)
      .class(sx(styles.sidebar))
      .children(h.div.class(sx(styles.sidebarContent)).children(slots.sidebar)),
    h.div.class(sx(styles.main)).children(...slots.main)
  );

// Mobile first: on a narrow screen the sidebar is a row of tags above the
// content, and only the wide layout's column can be hidden.
const styles = stylex.create({
  layout: {
    display: "grid",
    gridTemplateColumns: {
      default: "minmax(0, 1fr)",
      [wide]: {
        default: "200px minmax(0, 1fr)",
        [stylex.when.ancestor('[data-sidebar="closed"]', sidebarShell)]:
          "0px minmax(0, 1fr)",
      },
    },
    alignItems: "start",
    columnGap: {
      default: space.xxl,
      [stylex.when.ancestor('[data-sidebar="closed"]', sidebarShell)]: 0,
    },
    rowGap: space.xl,
    transitionProperty: "grid-template-columns, column-gap",
    transitionDuration: { default: "250ms", [reducedMotion]: "0s" },
    transitionTimingFunction: "cubic-bezier(0.2, 0, 0, 1)",
  },
  sidebar: {
    position: { default: "static", [wide]: "sticky" },
    top: space.xl,
    minWidth: 0,
    overflow: { default: "visible", [wide]: "clip" },
    overflowClipMargin: space.sm,
    opacity: {
      default: 1,
      [wide]: {
        default: 1,
        [stylex.when.ancestor('[data-sidebar="closed"]', sidebarShell)]: 0,
      },
    },
    visibility: {
      default: "visible",
      [wide]: {
        default: "visible",
        [stylex.when.ancestor('[data-sidebar="closed"]', sidebarShell)]:
          "hidden",
      },
    },
    transitionProperty: "opacity, visibility",
    transitionDuration: { default: "250ms", [reducedMotion]: "0s" },
    transitionTimingFunction: "cubic-bezier(0.2, 0, 0, 1)",
    viewTransitionName: "sidebar",
  },
  sidebarContent: {
    width: { default: "auto", [wide]: 200 },
  },
  // As wide as it is beside the open sidebar, so hiding the sidebar moves the
  // content to the middle without making its lines any longer.
  main: {
    display: "flex",
    flexDirection: "column",
    gap: space.xl,
    justifySelf: "center",
    width: "100%",
    maxWidth: 752,
    minWidth: 0,
  },
});
