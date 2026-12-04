import type { Html } from "effect/ui/html";

import * as stylex from "@stylexjs/stylex";

import { Spinner } from "./loading.ts";
import { states } from "./states.ts";
import { sx } from "./sx.ts";
import {
  color,
  control,
  focus,
  fontSize,
  radius,
  space,
} from "./tokens.stylex.ts";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";

type Extra = ReadonlyArray<stylex.StyleXStyles | false>;

export const button = <M>(
  h: Html.H<M>,
  variant: ButtonVariant = "secondary",
  ...extra: Extra
) =>
  h.button
    .attr("type", "button")
    .class(sx(styles.base, states.layer, styles[variant], ...extra));

type Pending = {
  readonly label: string;
  readonly pending: boolean;
  readonly unavailable?: boolean;
};

const ariaFlag = (on: boolean) => (on ? "true" : undefined);

const pendingLook = (pending: boolean, unavailable: boolean) =>
  pending ? styles.pending : unavailable && styles.unavailable;

const pendingContent = <M>(h: Html.H<M>, label: string, pending: boolean) => [
  h.span.class(sx(styles.label, pending && styles.labelHidden)).children(label),
  pending && h.span.class(sx(styles.spinnerSlot)).children(Spinner(h)),
];

export const pendingButton = <M>(
  h: Html.H<M>,
  variant: ButtonVariant,
  { label, pending, unavailable = false }: Pending
) =>
  button(h, variant, pendingLook(pending, unavailable))
    .attr("aria-busy", ariaFlag(pending))
    .attr("aria-disabled", ariaFlag(pending || unavailable))
    .children(...pendingContent(h, label, pending));

const reducedMotion = "@media (prefers-reduced-motion: reduce)";

const fadeIn = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

const styles = stylex.create({
  base: {
    position: "relative",
    display: "inline-flex",
    alignItems: "center",
    gap: space.xs,
    height: control.height,
    paddingInline: space.md,
    borderRadius: radius.md,
    borderWidth: control.borderWidth,
    borderStyle: "solid",
    borderColor: "transparent",
    fontFamily: "inherit",
    fontSize: fontSize.sm,
    fontWeight: 500,
    cursor: { default: "pointer", ":disabled": "not-allowed" },
    opacity: { default: 1, ":disabled": 0.5 },
    outline: {
      default: "none",
      ":focus-visible": `${focus.width} solid ${color.focus}`,
    },
    outlineOffset: 2,
    whiteSpace: "nowrap",
  },
  pending: { cursor: "progress", backgroundImage: "none" },
  unavailable: { cursor: "not-allowed", opacity: 0.5, backgroundImage: "none" },
  label: {
    transitionProperty: "opacity",
    transitionDuration: { default: "120ms", [reducedMotion]: "0s" },
  },
  labelHidden: { opacity: 0 },
  spinnerSlot: {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    animationName: fadeIn,
    animationDuration: { default: "120ms", [reducedMotion]: "1ms" },
    animationFillMode: "both",
  },
  primary: {
    backgroundColor: color.surfaceEmphasis,
    color: color.textOnEmphasis,
  },
  secondary: {
    backgroundColor: color.surfaceSubtle,
    color: color.text,
    borderColor: color.border,
  },
  ghost: {
    backgroundColor: "transparent",
    color: color.text,
  },
  danger: {
    backgroundColor: color.surface,
    color: color.textDanger,
    borderColor: color.borderDanger,
  },
});
