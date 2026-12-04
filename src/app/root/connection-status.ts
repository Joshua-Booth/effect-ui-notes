import * as stylex from "@stylexjs/stylex";
import { Effect, Schema, Stream } from "effect";
import { Subscription, UiSchema } from "effect/ui";
import { Html, HtmlSubscription } from "effect/ui/html";
import { Wifi, WifiOff } from "lucide";

import { color, fontSize, radius, space } from "#shared/tokens.stylex";
import { icon, sx } from "#shared/ui";

import { t } from "./copy.ts";

export const ConnectionMessage = UiSchema.TaggedEnum({
  ChangedConnectivity: { online: Schema.Boolean },
  ElapsedBackOnline: {},
});

const Connection = Schema.Literals(["online", "offline", "backOnline"]);
type Connection = typeof Connection.Type;

type H = Html.H<typeof ConnectionMessage.Type>;

const backOnlineFor = "3 seconds";

const next = (connection: Connection, online: boolean): Connection => {
  if (!online) return "offline";
  return connection === "offline" ? "backOnline" : connection;
};

const offline = (h: H) => [
  icon(h, WifiOff, styles.icon),
  h.span.children(
    t("offline"),
    " ",
    h.span.class(sx(styles.detail)).children(t("offlineDetail"))
  ),
];

const backOnline = (h: H) => [
  icon(h, Wifi, styles.icon),
  h.span.children(t("backOnline")),
];

// The status element stays in the page while online, empty, so screen
// readers announce the change when words appear in it.
export const ConnectionStatus = Html.component({
  name: "ConnectionStatus",
  model: Connection,
  message: ConnectionMessage,
}).make({
  init: (): Connection => "online",
  update: {
    ChangedConnectivity: ($, { online }) => next($.model, online),
    ElapsedBackOnline: ($) => ($.model === "backOnline" ? "online" : $.model),
  },
  subscriptions: ({ model }) => [
    HtmlSubscription.onConnectivity((online) =>
      ConnectionMessage.ChangedConnectivity({ online })
    ),
    model === "backOnline" &&
      Subscription.make(
        "back-online",
        Stream.fromEffect(
          Effect.as(
            Effect.sleep(backOnlineFor),
            ConnectionMessage.ElapsedBackOnline()
          )
        )
      ),
  ],
  view: (h, connection) =>
    h.p
      .attr("role", "status")
      .class(sx(styles.root))
      .children(
        connection !== "online" &&
          h.span
            .key(connection)
            .class(sx(styles.notice))
            .children(connection === "offline" ? offline(h) : backOnline(h))
      ),
});

const appear = stylex.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

const reducedMotion = "@media (prefers-reduced-motion: reduce)";
const narrow = "@media (max-width: 640px)";

const styles = stylex.create({
  root: {
    margin: 0,
    marginInlineStart: "auto",
    minWidth: 0,
  },
  notice: {
    display: "flex",
    alignItems: "center",
    minWidth: 0,
    gap: space.xs,
    paddingBlock: space.xs,
    paddingInline: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.surfaceSubtle,
    color: color.textMuted,
    fontSize: fontSize.sm,
    animationName: appear,
    animationDuration: { default: "150ms", [reducedMotion]: "1ms" },
    animationTimingFunction: "ease-out",
  },
  icon: {
    flexShrink: 0,
    width: 16,
    height: 16,
  },
  detail: {
    position: { default: null, [narrow]: "absolute" },
    width: { default: null, [narrow]: 1 },
    height: { default: null, [narrow]: 1 },
    overflow: { default: null, [narrow]: "hidden" },
    clipPath: { default: null, [narrow]: "inset(50%)" },
  },
});
