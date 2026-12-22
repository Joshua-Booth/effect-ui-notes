import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Head } from "effect/ui";
import { Html } from "effect/ui/html";

import { AppRoute } from "#shared/routes";
import { fontSize, lineHeight, space } from "#shared/tokens.stylex";
import { link, page, sx } from "#shared/ui";

import { t } from "./copy.ts";

export const NotFoundPage = Html.component({
  name: "NotFoundPage",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  head: () => [Head.title(t("heading"))],
  view: (h) =>
    h.section
      .class(sx(page.root, page.panel))
      .children(
        h.div
          .class(sx(page.content, styles.content))
          .children(
            h.h1.class(sx(styles.heading)).children(t("heading")),
            h.p.class(sx(styles.text)).children(t("text")),
            link(h, AppRoute.Index.href()).children(t("backToAll"))
          )
      ),
});

const styles = stylex.create({
  content: {
    alignItems: "flex-start",
    gap: space.md,
  },
  heading: {
    margin: 0,
    fontSize: fontSize.xl,
    fontWeight: 600,
    lineHeight: lineHeight.xl,
  },
  text: {
    margin: 0,
  },
});
