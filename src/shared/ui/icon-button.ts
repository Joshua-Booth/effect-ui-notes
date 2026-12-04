import * as stylex from "@stylexjs/stylex";

import { color, focus, radius } from "./tokens.stylex.ts";

export const iconButton = stylex.create({
  root: {
    display: "inline-grid",
    placeItems: "center",
    flexShrink: 0,
    width: 32,
    height: 32,
    padding: 0,
    borderWidth: 0,
    borderRadius: radius.md,
    backgroundColor: "transparent",
    cursor: "pointer",
    outline: {
      default: "none",
      ":focus-visible": `${focus.width} solid ${color.focus}`,
    },
    outlineOffset: 1,
  },
  icon: {
    width: 18,
    height: 18,
  },
});
