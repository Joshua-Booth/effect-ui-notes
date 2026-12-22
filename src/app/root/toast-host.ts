import type { ToastItem } from "effect/ui/kit";

import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Component, UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { ToasterRelay, ToastProvider } from "effect/ui/kit";
import { X } from "lucide";

import { color, focus, fontSize, radius, space } from "#shared/tokens.stylex";
import {
  icon,
  iconButton,
  pendingButton,
  states,
  sx,
  withTip,
} from "#shared/ui";

import { t } from "./copy.ts";
import { OfferedUndo } from "./deletions.ts";

const undoTimeout = 8000;

const ToastHostMessage = UiSchema.TaggedEnum({
  RequestedTip: { id: Schema.String },
  ClosedTip: { id: Schema.String },
  ClickedUndo: { id: Schema.String },
  Dismissed: { id: Schema.String },
});

const ToastHostEvents = UiSchema.TaggedEnum({
  RequestedUndo: { toastId: Schema.String },
  Dismissed: { toastId: Schema.String },
});

type H = Html.H<typeof ToastHostMessage.Type>;
type Parts = Component.Headless.Parts<typeof ToastProvider>;

interface Shown {
  readonly undos: ReadonlyArray<OfferedUndo>;
  readonly tip: string | null;
}

const undoButton = (
  h: H,
  toast: ToastItem,
  undos: ReadonlyArray<OfferedUndo>
) => {
  const undo = undos.find(({ toastId }) => toastId === toast.id);
  return (
    undo !== undefined &&
    pendingButton(h, "secondary", {
      label: t("undo"),
      pending: undo.pending,
    }).on("click", ToastHostMessage.ClickedUndo({ id: toast.id }))
  );
};

const description = (h: H, parts: Parts, toast: ToastItem) =>
  parts
    .description({
      element: h.p.class(
        sx(styles.description, toast.type === "error" && styles.error)
      ),
      toast,
    })
    .children(toast.description);

const text = (h: H, parts: Parts, toast: ToastItem) =>
  h.div.class(sx(styles.text)).children(
    parts
      .title({
        element: h.p.class(
          sx(
            styles.title,
            toast.type === "error" &&
              toast.description === undefined &&
              styles.error
          )
        ),
        toast,
      })
      .children(toast.title),
    toast.description !== undefined && description(h, parts, toast)
  );

const dismissTip = (toast: ToastItem, tip: string | null) => ({
  text: t("dismiss"),
  open: tip === toast.id,
  onOpen: () => ToastHostMessage.RequestedTip({ id: toast.id }),
  onClose: () => ToastHostMessage.ClosedTip({ id: toast.id }),
});

const dismiss = (h: H, parts: Parts, toast: ToastItem, tip: string | null) =>
  withTip(h, `dismiss-tip:${toast.id}`, dismissTip(toast, tip), (trigger) =>
    parts
      .close({
        element: trigger(h.button)
          .attr("aria-label", t("dismiss"))
          .class(sx(iconButton.root, states.layer, states.iconText)),
        toast,
      })
      .children(icon(h, X, styles.closeIcon))
  );

const toastView = (
  h: H,
  parts: Parts,
  toast: ToastItem,
  { undos, tip }: Shown
) =>
  parts
    .root({
      element: h.div.class(
        sx(styles.toast, toast.transitionStatus !== undefined && styles.away)
      ),
      toast,
    })
    .children(
      text(h, parts, toast),
      undoButton(h, toast, undos),
      dismiss(h, parts, toast, tip)
    );

export const ToastHost = Html.component({
  name: "ToastHost",
  props: Schema.Struct({ undos: Schema.Array(OfferedUndo) }),
  // The toast whose Dismiss tooltip is showing.
  model: Schema.Struct({ tip: Schema.NullOr(Schema.String) }),
  message: ToastHostMessage,
  events: ToastHostEvents,
}).make({
  init: () => ({ tip: null }),
  update: {
    RequestedTip: ($, { id }) => $.evolve({ tip: id }),
    ClosedTip: ($, { id }) =>
      $.model.tip === id ? $.evolve({ tip: null }) : $,
    ClickedUndo: ($, { id }) =>
      $.emit(ToastHostEvents.RequestedUndo({ toastId: id })),
    Dismissed: ($, { id }) =>
      $.emit(ToastHostEvents.Dismissed({ toastId: id })),
  },
  view: (h, { tip }) =>
    ToastProvider(h, {
      props: { timeout: undoTimeout },
      onEmit: { Dismissed: ({ id }) => ToastHostMessage.Dismissed({ id }) },
      view: (parts) =>
        h.div
          .class(sx(styles.host))
          .children(
            ToasterRelay(h, {}),
            parts
              .viewport(
                h.div
                  .attr("aria-label", t("notifications"))
                  .class(sx(styles.viewport))
              )
              .children(
                parts.toasts.map((toast) =>
                  toastView(h, parts, toast, { undos: h.props.undos, tip })
                )
              )
          ),
    }),
});

const styles = stylex.create({
  host: {
    display: "contents",
  },
  viewport: {
    display: "flex",
    flexDirection: "column-reverse",
    gap: space.sm,
    top: "auto",
    insetInlineEnd: "auto",
    insetInlineStart: space.lg,
    bottom: space.lg,
    width: `min(24rem, calc(100vw - 2 * ${space.lg}))`,
    margin: 0,
    padding: 0,
    borderWidth: 0,
    backgroundColor: "transparent",
    overflow: "visible",
    outline: "none",
  },
  toast: {
    display: "flex",
    alignItems: "center",
    gap: space.sm,
    paddingBlock: space.sm,
    paddingInlineStart: space.md,
    paddingInlineEnd: space.sm,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.borderControl,
    borderRadius: radius.md,
    backgroundColor: color.surface,
    color: color.text,
    opacity: 1,
    transform: "none",
    transitionProperty: "opacity, transform",
    transitionDuration: {
      default: "150ms",
      "@media (prefers-reduced-motion: reduce)": "0s",
    },
    outline: {
      default: "none",
      ":focus-visible": `${focus.width} solid ${color.focus}`,
    },
    outlineOffset: 2,
  },
  away: {
    opacity: 0,
    transform: "translateY(8px)",
  },
  text: {
    display: "flex",
    flexDirection: "column",
    flexGrow: 1,
    minWidth: 0,
  },
  title: {
    margin: 0,
    fontSize: fontSize.sm,
    fontWeight: 500,
  },
  description: {
    margin: 0,
    fontSize: fontSize.sm,
    color: color.textMuted,
  },
  error: {
    color: color.textDanger,
  },
  closeIcon: {
    width: 16,
    height: 16,
  },
});
