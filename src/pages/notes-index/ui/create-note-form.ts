import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Component } from "effect/ui";
import { Html, HtmlCommand } from "effect/ui/html";

import { titleProblem, titleProblemText } from "#entities/note";

import { color, fontSize, space } from "#shared/tokens.stylex";
import { pendingButton, sx, TextField } from "#shared/ui";

import { CreateNote } from "../api/create-note.ts";
import { CreateAttempt, retriedId } from "../model/create-attempt.ts";
import {
  CreateNoteFormEvents,
  CreateNoteFormMessage,
} from "../model/messages.ts";
import { t } from "./copy.ts";

const TitleRef = Html.ref("CreateNoteForm.title", "input");

const increment = (count: number) => count + 1;

export const CreateNoteFormNoDeps = Html.component({
  name: "CreateNoteForm",
  props: Schema.Struct({ tag: Schema.NullOr(Schema.String) }),
  model: Schema.Struct({
    title: Schema.String,
    submitted: Schema.Boolean,
    failed: Schema.Boolean,
    failedAttempt: Schema.NullOr(CreateAttempt),
    creating: Schema.Boolean,
    refusals: Schema.Int,
  }),
  message: CreateNoteFormMessage,
  events: CreateNoteFormEvents,
}).make({
  init: () => ({
    title: "",
    submitted: false,
    failed: false,
    failedAttempt: null,
    creating: false,
    refusals: 0,
  }),
  update: {
    UpdatedTitle: ($, { title }) => $.evolve({ title }),
    SubmittedForm: ($) => {
      if ($.model.creating) return $.model;
      const note = {
        title: $.model.title.trim(),
        tags: $.props.tag === null ? [] : [$.props.tag],
      };
      return titleProblem($.model.title) === null
        ? $.evolve({ submitted: true, failed: false, creating: true }).run(
            CreateNote.make({
              id: retriedId($.model.failedAttempt, note),
              ...note,
            })
          )
        : $.evolve({ submitted: true, refusals: increment }).run(
            HtmlCommand.focus(TitleRef, () => Component.noop)
          );
    },
    SucceededCreateNote: ($, { note }) =>
      $.evolve({
        title: "",
        submitted: false,
        failedAttempt: null,
        creating: false,
      }).emit(CreateNoteFormEvents.Created({ note })),
    FailedCreateNote: ($, { id, title, tags }) =>
      $.evolve({
        failed: true,
        failedAttempt: { id, title, tags },
        creating: false,
      }),
  },
  view: (h, model) => {
    const { creating } = model;
    return h.form
      .attr("aria-label", t("newNote"))
      .class(sx(styles.form))
      .on("submit", CreateNoteFormMessage.SubmittedForm())
      .children(
        TextField(h, {
          key: "title",
          label: t("newNote"),
          value: model.title,
          error: model.submitted
            ? titleProblemText(titleProblem(model.title))
            : null,
          onUpdate: (title) => CreateNoteFormMessage.UpdatedTitle({ title }),
          ref: TitleRef,
          refusals: model.refusals,
          action: pendingButton(h, "primary", {
            label: t("create"),
            pending: creating,
          }).attr("type", "submit"),
        }),
        model.failed &&
          h.p
            .attr("role", "alert")
            .class(sx(styles.alert))
            .children(t("createFailed"))
      );
  },
});

export const CreateNoteForm = CreateNoteFormNoDeps.pipe(
  Component.provide(CreateNote.layer)
);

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
