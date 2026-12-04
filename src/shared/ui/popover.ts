import * as stylex from "@stylexjs/stylex";

import { color, fontSize, radius, space } from "./tokens.stylex.ts";

const reducedMotion = "@media (prefers-reduced-motion: reduce)";
const forcedColors = "@media (forced-colors: active)";

export const popover = stylex.create({
  positioner: {
    margin: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    overflow: "visible",
    color: "inherit",
  },
  popup: {
    display: "flex",
    flexDirection: "column",
    gap: space.xxs,
    minWidth: 168,
    padding: space.xs,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.borderControl,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    boxShadow: `0 8px 24px -6px ${color.shadowPopover}`,
    color: color.text,
    opacity: 1,
    transform: "none",
    transformOrigin: "var(--transform-origin)",
    transitionProperty: "opacity, transform",
    transitionDuration: "160ms",
    transitionTimingFunction: "cubic-bezier(0.2, 0, 0, 1)",
    outline: "none",
  },
  away: {
    opacity: 0,
    transform: { default: "scale(0.96)", [reducedMotion]: "none" },
  },
  leaving: {
    transitionDuration: "100ms",
    transitionTimingFunction: "ease-in",
  },
  item: {
    display: "flex",
    alignItems: "center",
    gap: space.sm,
    height: 32,
    paddingInline: space.sm,
    borderRadius: radius.sm,
    fontSize: fontSize.sm,
    cursor: "default",
    userSelect: "none",
    outline: "none",
  },
  highlighted: {
    backgroundColor: {
      default: color.surfaceSubtle,
      [forcedColors]: "Highlight",
    },
    color: { default: color.text, [forcedColors]: "HighlightText" },
  },
});
