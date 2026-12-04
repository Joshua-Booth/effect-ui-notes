import type { Html } from "effect/ui/html";

import * as stylex from "@stylexjs/stylex";

import { sx } from "./sx.ts";
import { color, focus, fontSize, radius } from "./tokens.stylex.ts";

export const link = <M>(h: Html.H<M>, href: string) =>
  h.a.attr("href", href).class(sx(styles.link));

const styles = stylex.create({
  link: {
    color: color.text,
    fontSize: fontSize.sm,
    textUnderlineOffset: 3,
    textDecorationColor: { default: color.textMuted, ":hover": color.text },
    borderRadius: radius.sm,
    outline: {
      default: "none",
      ":focus-visible": `${focus.width} solid ${color.focus}`,
    },
    outlineOffset: 2,
  },
});
