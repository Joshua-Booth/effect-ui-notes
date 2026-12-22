import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Html } from "effect/ui/html";
import { Pin } from "lucide";

import { color } from "#shared/tokens.stylex";
import { icon, iconButton, press, states, sx, withTip } from "#shared/ui";

import { PinButtonEvents, PinButtonMessage } from "../model/messages.ts";
import { t } from "./copy.ts";

const pinIcon = <M>(h: Html.H<M>, filled: boolean) =>
  icon(h, Pin, iconButton.icon, styles.pin, filled && styles.filled).attr(
    "fill",
    "currentColor"
  );

// The app sends the pin, not this button, so one still on its way gets there
// after the page is left.
export const PinButton = Html.component({
  name: "PinButton",
  props: Schema.Struct({
    title: Schema.String,
    pinned: Schema.Boolean,
    pending: Schema.Boolean,
  }),
  model: Schema.Struct({ tip: Schema.Boolean }),
  message: PinButtonMessage,
  events: PinButtonEvents,
}).make({
  init: () => ({ tip: false }),
  update: {
    Clicked: ($) =>
      $.emit(PinButtonEvents.Toggled({ pinned: !$.props.pinned })),
    RequestedTip: ($) => $.evolve({ tip: true }),
    ClosedTip: ($) => $.evolve({ tip: false }),
  },
  view: (h, model) => {
    const { pending, pinned, title } = h.props;
    const tip = {
      text: t("tip"),
      open: model.tip,
      onOpen: () => PinButtonMessage.RequestedTip(),
      onClose: () => PinButtonMessage.ClosedTip(),
    };
    return withTip(h, "tip", tip, (trigger) =>
      trigger(h.button)
        .attr("type", "button")
        .attr("aria-pressed", pinned ? "true" : "false")
        .attr("aria-label", t("pin", { title }))
        .attr("aria-busy", pending ? "true" : undefined)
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
    );
  },
});

const styles = stylex.create({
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
});
