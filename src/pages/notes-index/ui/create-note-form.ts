import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Component } from "effect/ui";
import { Html, HtmlCommand } from "effect/ui/html";
import { Plus } from "lucide";

import { titleProblem, titleProblemText } from "#entities/note";

import { color, fontSize, space } from "#shared/tokens.stylex";
import { pendingButton, sx, TextField } from "#shared/ui";

import { Creation, isBusy } from "../model/creations.ts";
import {
  CreateNoteFormEvents,
  CreateNoteFormMessage,
} from "../model/messages.ts";
import { t } from "./copy.ts";

const TitleRef = Html.ref("CreateNoteForm.title", "input");

const increment = (count: number) => count + 1;

export const CreateNoteForm = Html.component({
  name: "CreateNoteForm",
  props: Schema.Struct({ creation: Schema.NullOr(Creation) }),
  model: Schema.Struct({
    title: Schema.String,
    submitted: Schema.Boolean,
    refusals: Schema.Int,
  }),
  message: CreateNoteFormMessage,
  events: CreateNoteFormEvents,
}).make({
  init: ($) => ({
    title: $.props.creation?.title ?? "",
    submitted: $.props.creation !== null,
    refusals: 0,
  }),
  update: {
    UpdatedTitle: ($, { title }) => $.evolve({ title }),
    SubmittedForm: ($) =>
      titleProblem($.model.title) === null
        ? $.evolve({ submitted: true }).emit(
            CreateNoteFormEvents.Submitted({ title: $.model.title.trim() })
          )
        : $.evolve({ submitted: true, refusals: increment }).run(
            HtmlCommand.focus(TitleRef, () => Component.noop)
          ),
  },
  view: (h, model) =>
    h.form
      .attr("aria-label", t("newNote"))
      .class(sx(styles.form))
      .on("submit", CreateNoteFormMessage.SubmittedForm())
      .children(
        TextField(h, {
          key: "title",
          label: t("newNote"),
          labelHidden: true,
          placeholder: t("newNoteTitle"),
          icon: Plus,
          value: model.title,
          error: model.submitted
            ? titleProblemText(titleProblem(model.title))
            : null,
          onUpdate: (title) => CreateNoteFormMessage.UpdatedTitle({ title }),
          ref: TitleRef,
          refusals: model.refusals,
          action: pendingButton(h, "primary", {
            label: t("create"),
            pending: isBusy(h.props.creation),
          }).attr("type", "submit"),
        }),
        h.props.creation?.stage === "failed" &&
          h.p
            .attr("role", "alert")
            .class(sx(styles.alert))
            .children(t("createFailed"))
      ),
});

const styles = stylex.create({
  form: {
    display: "flex",
    flexDirection: "column",
    gap: space.sm,
  },
  alert: {
    margin: 0,
    color: color.textDanger,
    fontSize: fontSize.sm,
  },
});
