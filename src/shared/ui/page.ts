import * as stylex from "@stylexjs/stylex";

import { color, radius, space } from "./tokens.stylex.ts";

const narrow = "@media (max-width: 720px)";

export const page = stylex.create({
  root: {
    backgroundColor: color.surface,
    color: color.text,
  },
  frame: {
    backgroundColor: color.surfaceFrame,
  },
  // The sheet inside the frame that holds the page's content. On a narrow
  // screen it reaches the edges.
  panel: {
    boxSizing: "border-box",
    minWidth: 0,
    paddingBlock: { default: space.xxl, [narrow]: space.xl },
    paddingInline: { default: space.xl, [narrow]: space.lg },
    borderStyle: "solid",
    borderColor: color.border,
    borderBlockStartWidth: 1,
    borderBlockEndWidth: { default: 1, [narrow]: 0 },
    borderInlineWidth: { default: 1, [narrow]: 0 },
    borderStartStartRadius: radius.lg,
    borderStartEndRadius: radius.lg,
    borderEndStartRadius: { default: radius.lg, [narrow]: 0 },
    borderEndEndRadius: { default: radius.lg, [narrow]: 0 },
  },
  content: {
    display: "flex",
    flexDirection: "column",
    gap: space.xl,
    maxWidth: 752,
    marginInline: "auto",
  },
});
