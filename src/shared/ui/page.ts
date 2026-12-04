import * as stylex from "@stylexjs/stylex";

import { color } from "./tokens.stylex.ts";

export const page = stylex.create({
  root: {
    backgroundColor: color.surface,
    color: color.text,
  },
});
