import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Command, Component } from "effect/ui";
import { Html } from "effect/ui/html";
import { Pin } from "lucide";

import { color, fontSize, space } from "#shared/tokens.stylex";
import { icon, iconButton, press, states, sx, withTip } from "#shared/ui";

import { SetPinned } from "../api/set-pinned.ts";
import { PinButtonMessage } from "../model/messages.ts";
import {
  click,
  idle,
  PinRequest,
  settle,
  type Step,
  shownPinned,
} from "../model/pin-request.ts";
import { t } from "./copy.ts";

const pinIcon = <M>(h: Html.H<M>, filled: boolean) =>
  icon(h, Pin, iconButton.icon, styles.pin, filled && styles.filled).attr(
    "fill",
    "currentColor"
  );

const refetchBudget = "5 seconds";

const sends = (id: string, { send }: Step) =>
  send === null
    ? []
    : [
        SetPinned.make({ id, pinned: send }).pipe(
          Command.afterRefetch(refetchBudget)
        ),
      ];

export const PinButtonNoDeps = Html.component({
  name: "PinButton",
  props: Schema.Struct({
    id: Schema.String,
    title: Schema.String,
    pinned: Schema.Boolean,
  }),
  model: Schema.Struct({ ...PinRequest.fields, tip: Schema.Boolean }),
  message: PinButtonMessage,
}).make({
  init: () => ({ ...idle, tip: false }),
  update: {
    Clicked: ($) => {
      const step = click($.model, $.props.pinned);
      return $.evolve(step.request).run(...sends($.props.id, step));
    },
    SucceededSetPinned: ($) => {
      const step = settle($.model, "saved");
      return $.evolve(step.request).run(...sends($.props.id, step));
    },
    FailedSetPinned: ($) => {
      const step = settle($.model, "failed");
      return $.evolve(step.request).run(...sends($.props.id, step));
    },
    GoneSetPinned: ($) => $.evolve(settle($.model, "gone").request),
    RequestedTip: ($) => $.evolve({ tip: true }),
    ClosedTip: ($) => $.evolve({ tip: false }),
  },
  view: (h, model) => {
    const running = h.isRunning(SetPinned);
    const pinned = shownPinned(model, h.props.pinned);
    const tip = {
      text: t("tip"),
      open: model.tip,
      onOpen: () => PinButtonMessage.RequestedTip(),
      onClose: () => PinButtonMessage.ClosedTip(),
    };
    return h.span.class(sx(styles.root)).children(
      withTip(h, "tip", tip, (trigger) =>
        trigger(h.button)
          .attr("type", "button")
          .attr("aria-pressed", pinned ? "true" : "false")
          .attr("aria-label", t("pin", { title: h.props.title }))
          .attr("aria-busy", running ? "true" : undefined)
          .class(
            sx(
              iconButton.root,
              states.layer,
              states.iconText,
              press.root,
              pinned && styles.pressed
            )
          )
          .on("click", PinButtonMessage.Clicked())
          .children(pinIcon(h, pinned))
      ),
      model.failed &&
        h.span
          .attr("role", "alert")
          .class(sx(styles.failed))
          .children(t("failed"))
    );
  },
});

export const PinButton = PinButtonNoDeps.pipe(
  Component.provide(SetPinned.layer)
);

const styles = stylex.create({
  root: {
    display: "inline-flex",
    alignItems: "center",
    gap: space.xs,
  },
  pressed: {
    color: color.text,
  },
  pin: {
    fillOpacity: 0,
    transitionProperty: "fill-opacity, color",
    transitionDuration: "150ms",
    transitionTimingFunction: "cubic-bezier(0.2, 0, 0, 1)",
  },
  filled: {
    fillOpacity: 1,
  },
  failed: {
    color: color.textDanger,
    fontSize: fontSize.sm,
  },
});
