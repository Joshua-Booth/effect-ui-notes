import type { View } from "effect/ui";
import type { Html } from "effect/ui/html";

import * as stylex from "@stylexjs/stylex";

import { sx } from "./sx.ts";
import {
  color,
  control,
  fontSize,
  lineHeight,
  radius,
} from "./tokens.stylex.ts";
import { visuallyHidden } from "./visually-hidden.ts";

const appear = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

const pulse = stylex.keyframes({
  "0%": { opacity: 1 },
  "50%": { opacity: 0.6 },
  "100%": { opacity: 1 },
});

const spin = stylex.keyframes({
  to: { transform: "rotate(360deg)" },
});

export const Loading = <M>(
  h: Html.H<M>,
  options: { readonly label: string; readonly shapes: View.Children<M, never> }
) =>
  h.div
    .attr("role", "status")
    .attr("aria-busy", "true")
    .class(sx(styles.region))
    .children(
      h.span.class(sx(visuallyHidden.root)).children(options.label),
      h.div.attr("aria-hidden", "true").children(...options.shapes)
    );

export const Skeleton = <M>(
  h: Html.H<M>,
  ...shape: ReadonlyArray<stylex.StyleXStyles>
) => h.span.class(sx(styles.bone, ...shape));

export const skeleton = stylex.create({
  textSm: {
    fontSize: fontSize.sm,
    height: "1em",
    marginBlock: `calc((${lineHeight.sm} - 1em) / 2)`,
  },
  textBase: {
    fontSize: fontSize.base,
    height: "1em",
    marginBlock: `calc((${lineHeight.base} - 1em) / 2)`,
  },
  textXl: {
    fontSize: fontSize.xl,
    height: "1em",
    marginBlock: `calc((${lineHeight.xl} - 1em) / 2)`,
  },
  control: { height: control.height },
  chip: { height: 24 },
});

export const Spinner = <M>(h: Html.H<M>) =>
  h.span.attr("aria-hidden", "true").class(sx(styles.spinner));

const reducedMotion = "@media (prefers-reduced-motion: reduce)";
const forcedColors = "@media (forced-colors: active)";

const styles = stylex.create({
  region: {
    animationName: appear,
    animationDuration: { default: "200ms", [reducedMotion]: "1ms" },
    animationDelay: "200ms",
    animationFillMode: "both",
  },
  bone: {
    display: "block",
    borderRadius: radius.sm,
    backgroundColor: { default: color.skeleton, [forcedColors]: "GrayText" },
    forcedColorAdjust: "none",
    animationName: { default: pulse, [reducedMotion]: "none" },
    animationDuration: "1.6s",
    animationIterationCount: "infinite",
    animationTimingFunction: "ease-in-out",
  },
  spinner: {
    display: "inline-block",
    flexShrink: 0,
    width: "1em",
    height: "1em",
    boxSizing: "border-box",
    borderRadius: "50%",
    borderWidth: 2,
    borderStyle: "solid",
    borderColor: "currentColor",
    borderTopColor: "transparent",
    forcedColorAdjust: "none",
    animationName: { default: spin, [reducedMotion]: "none" },
    animationDuration: "700ms",
    animationIterationCount: "infinite",
    animationTimingFunction: "linear",
  },
});
