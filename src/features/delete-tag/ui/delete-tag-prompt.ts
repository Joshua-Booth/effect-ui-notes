import * as stylex from "@stylexjs/stylex";
import { Option, Schema, Stream } from "effect";
import { AsyncResult } from "effect/reactivity";
import { Component, Subscription } from "effect/ui";
import { Html, HtmlCommand } from "effect/ui/html";

import { ListTags, type TagSummary } from "#shared/api";
import { color, focus, fontSize, radius, space } from "#shared/tokens.stylex";
import { button, sx } from "#shared/ui";

import {
  DeleteTagPromptEvents as Events,
  DeleteTagPromptMessage as Msg,
} from "../model/messages.ts";
import { t } from "./copy.ts";

type H = Html.H<typeof Msg.Type>;

const PromptRef = Html.ref("DeleteTagPrompt.prompt", "div");

const silent = () => Component.noop;

const escape = ({ key }: Html.KeyPayload) =>
  key === "Escape" ? Msg.PressedEscape() : undefined;

interface Prompt {
  readonly tag: string;
  readonly count: number | null;
  readonly ids: {
    readonly title: string;
    readonly hint: string;
  };
}

const actions = (h: H) =>
  h.div
    .class(sx(styles.actions))
    .children(
      button(h, "danger")
        .on("click", Msg.ClickedConfirm())
        .children(t("confirm")),
      button(h, "secondary")
        .on("click", Msg.ClickedCancel())
        .children(t("cancel"))
    );

const prompt = (h: H, { tag, count, ids }: Prompt) =>
  h.div
    .ref(PromptRef)
    .attr("role", "group")
    .attr("aria-labelledby", ids.title)
    .attr("aria-describedby", count === null ? undefined : ids.hint)
    .attr("tabindex", "-1")
    .class(sx(styles.panel))
    .on("keydown", escape)
    .children(
      h.p
        .id(ids.title)
        .class(sx(styles.title))
        .children(t("question", { tag })),
      count !== null &&
        h.p.id(ids.hint).class(sx(styles.text)).children(t("count", { count })),
      actions(h)
    );

const countOf = (
  result: AsyncResult.AsyncResult<ReadonlyArray<TagSummary>, unknown>,
  tag: string
) =>
  Option.match(AsyncResult.value(result), {
    onNone: () => null,
    onSome: (tags) => tags.find(({ name }) => name === tag)?.count ?? null,
  });

export const DeleteTagPromptNoDeps = Html.component({
  name: "DeleteTagPrompt",
  props: Schema.Struct({ tag: Schema.String }),
  model: Schema.Null,
  message: Msg,
  events: Events,
  queries: {
    tags: { query: ListTags, args: () => ({}) },
  },
}).make({
  init: () => null,
  update: {
    Mounted: ($) => $.run(HtmlCommand.focus(PromptRef, silent)),
    ClickedCancel: ($) => $.emit(Events.Cancelled()),
    PressedEscape: ($) => $.emit(Events.Cancelled()),
    ClickedConfirm: ($) => $.emit(Events.Confirmed()),
  },
  subscriptions: ({ props }) => [
    Subscription.make("mounted", props.tag, () => Stream.make(Msg.Mounted())),
  ],
  view: (h) =>
    prompt(h, {
      tag: h.props.tag,
      count: countOf(h.queries.tags, h.props.tag),
      ids: { title: h.id("question"), hint: h.id("count") },
    }),
});

export const DeleteTagPrompt = DeleteTagPromptNoDeps.pipe(
  Component.provide(ListTags.layer)
);

const styles = stylex.create({
  panel: {
    display: "flex",
    flexDirection: "column",
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.borderWarning,
    backgroundColor: color.surfaceWarning,
    outline: {
      default: "none",
      ":focus-visible": `${focus.width} solid ${color.focus}`,
    },
    outlineOffset: 2,
  },
  title: {
    margin: 0,
    fontWeight: 600,
  },
  text: {
    margin: 0,
    fontSize: fontSize.sm,
    color: color.textMuted,
  },
  actions: {
    display: "flex",
    flexWrap: "wrap",
    gap: space.sm,
    marginTop: space.xs,
  },
});
