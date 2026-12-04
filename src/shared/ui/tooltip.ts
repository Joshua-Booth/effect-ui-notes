import type { Component, View } from "effect/ui";
import type { Html } from "effect/ui/html";

import * as stylex from "@stylexjs/stylex";
import { Tooltip, TooltipProvider } from "effect/ui/kit";

import {
  color,
  fontSize,
  lineHeight,
  radius,
  space,
} from "#shared/tokens.stylex";

import { popover } from "./popover.ts";
import { sx } from "./sx.ts";

export interface Tip<M> {
  readonly text: string;
  readonly shortcut?: string;
  readonly open: boolean;
  readonly onOpen: () => M;
  readonly onClose: () => M;
}

type Parts = Component.Headless.Parts<typeof Tooltip>;
export type TipTrigger = Parts["trigger"];

// The text is the start of the trigger's own accessible name, and the
// trigger's aria-keyshortcuts names its shortcut, so screen readers skip both.
const popup = <M>(h: Html.H<M>, parts: Parts, tip: Tip<M>) =>
  parts
    .positioner(h.div.class(sx(popover.positioner)))
    .children(
      parts
        .popup(h.div.attr("aria-hidden", "true").class(sx(styles.popup)))
        .children(
          tip.text,
          tip.shortcut !== undefined &&
            h.kbd.class(sx(styles.shortcut)).children(tip.shortcut)
        )
    );

// Draw any other kit component that shares the trigger, such as a Menu,
// inside `view`. Its parts then run in its own render, where the Menu numbers
// its triggers.
export const tipped = <M>(
  h: Html.H<M>,
  key: string,
  tip: Tip<M>,
  view: (trigger: TipTrigger, popup: View.Content<M>) => View.Content<M>
) =>
  Tooltip(h, {
    key,
    props: { open: tip.open, side: "bottom", sideOffset: 6 },
    onEmit: {
      RequestedOpen: () => tip.onOpen(),
      RequestedClose: () => tip.onClose(),
    },
    view: (parts) => view(parts.trigger, popup(h, parts, tip)),
  });

export const withTip = <M>(
  h: Html.H<M>,
  key: string,
  tip: Tip<M>,
  trigger: (part: TipTrigger) => View.Content<M>
) =>
  tipped(h, key, tip, (part, popup) =>
    h.span.class(sx(styles.anchor)).children(trigger(part), popup)
  );

// Once one tooltip in the group has shown, its neighbours show without the
// hover delay.
export const tipGroup = <M, R>(h: Html.H<M>, content: View.Content<M, R>) =>
  TooltipProvider(h, { props: {}, view: () => content });

const styles = stylex.create({
  anchor: {
    display: "contents",
  },
  popup: {
    maxWidth: 240,
    // Forced colours paint the transparent border, so the tooltip keeps an
    // edge. The padding gives back its 1px, for a 28px tooltip.
    paddingBlock: `calc(${space.xs} - 1px)`,
    paddingInline: space.sm,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: "transparent",
    borderRadius: radius.sm,
    backgroundColor: color.surfaceEmphasis,
    boxShadow: `0 4px 12px -4px ${color.shadowTooltip}`,
    color: color.textOnEmphasis,
    fontSize: fontSize.sm,
    lineHeight: lineHeight.sm,
    overflowWrap: "anywhere",
    opacity: { default: 1, "@starting-style": 0 },
    transitionProperty: "opacity",
    transitionDuration: "120ms",
    transitionTimingFunction: "ease-out",
  },
  shortcut: {
    marginInlineStart: space.sm,
    color: color.textOnEmphasisMuted,
    fontFamily: "inherit",
    fontSize: "inherit",
  },
});
