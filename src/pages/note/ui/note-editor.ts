import * as stylex from "@stylexjs/stylex";
import { Effect, Schema, Stream } from "effect";
import { Command, Component, Router, Subscription } from "effect/ui";
import { Html, HtmlCommand, HtmlSubscription } from "effect/ui/html";

import { titleProblem, titleProblemText } from "#entities/note";
import { TagColors } from "#entities/tag";

import { Note } from "#shared/api";
import { color, focus, fontSize, space } from "#shared/tokens.stylex";
import { pendingButton, sx, TextAreaField, TextField } from "#shared/ui";

import { SaveNote } from "../api/save-note.ts";
import { autosaveDelay } from "../config/autosave.ts";
import {
  blocksLeaving,
  canAutosave,
  canSave,
  draftFrom,
  leaveStep,
  NoteEditorModel,
  pendingTagProblem,
  pickTags,
  type SaveStatus,
  saveStatus,
  shownProblem,
  takesNewer,
  toDraft,
  unsaved,
  withTag,
} from "../model/draft.ts";
import { askingToLeave, Leave, savingToLeave } from "../model/leave.ts";
import { NoteEditorMessage } from "../model/messages.ts";
import { conflictingNote, type SaveProblem } from "../model/save-problem.ts";
import { t } from "./copy.ts";
import { LeavePrompt, LeavePromptRef } from "./leave-prompt.ts";
import { SaveProblemPanel } from "./save-problem-panel.ts";
import { TagsField } from "./tags-field.ts";

type H = Html.H<NoteEditorMessage>;

const NoteEditorDef = Html.component({
  name: "NoteEditor",
  props: Schema.Struct({
    note: Note,
    deleting: Schema.Boolean,
    colors: Schema.optional(TagColors),
  }),
  model: NoteEditorModel,
  message: NoteEditorMessage,
});

const EditFormRef = Html.ref("NoteEditor.form", "form");
const TitleRef = Html.ref("NoteEditor.title", "input");

const increment = (edits: number) => edits + 1;

const silent = () => Component.noop;

const requestSave = NoteEditorDef.update(($) =>
  canSave($.model) && !$.props.deleting
    ? $.evolve({ saving: true, problem: null }).run(
        SaveNote.make({ id: $.model.base.id, draft: toDraft($.model) })
      )
    : $.model
);

const keepMine = NoteEditorDef.update(($) => {
  const current = conflictingNote($.model.problem);
  return current === null
    ? $.model
    : $.combine(($) => $.evolve({ base: current, problem: null }), requestSave);
});

const useSaved = NoteEditorDef.update(($) => {
  const current = conflictingNote($.model.problem);
  return current === null
    ? $.model
    : $.evolve({ ...draftFrom(current), problem: null });
});

const addTag = NoteEditorDef.update(($) => {
  const problem = pendingTagProblem($.model);
  if (problem === null) {
    return $.evolve({
      tags: withTag($.model),
      tagInput: "",
      tagsOpen: false,
      edits: increment,
    });
  }
  return problem === "empty" ? $.model : $.evolve({ tagRefusals: increment });
});

const refuseBadTitle = NoteEditorDef.update(($) =>
  titleProblem($.model.title) === null
    ? $.model
    : $.evolve({ titleRefusals: increment }).run(
        HtmlCommand.focus(TitleRef, silent)
      )
);

const stay = NoteEditorDef.update(($) => $.evolve({ leave: null }));

const retry = (attempt: Router.Attempt) =>
  Router.Retry.make({ attempt }).pipe(Command.asNoop);

const holdFor = (attempt: Router.Attempt) =>
  NoteEditorDef.update(($) =>
    $.evolve({ leave: Leave.SavingFirst({ attempt }) })
  );

const askBeforeLeaving = (attempt: Router.Attempt) =>
  NoteEditorDef.update(($) =>
    $.evolve({ leave: Leave.Asking({ attempt }) }).run(
      HtmlCommand.focus(LeavePromptRef, silent)
    )
  );

const leaveFor = (attempt: Router.Attempt) =>
  NoteEditorDef.update(($) => {
    switch (leaveStep($.model, $.props.deleting)) {
      case "leave":
        return $.evolve({ leave: null }).run(retry(attempt));
      case "wait":
        return $.combine(holdFor(attempt));
      case "save":
        return $.combine(holdFor(attempt), requestSave);
      case "ask":
        return $.combine(askBeforeLeaving(attempt));
    }
  });

// Back online, the editor saves what it couldn't, and finishes a leave the
// user started while offline, as it would have had the save gone through.
const reconnect = NoteEditorDef.update(($) => {
  const attempt = askingToLeave($.model.leave);
  return attempt === null
    ? $.combine(requestSave)
    : $.combine(leaveFor(attempt));
});

const leaveAfterSave = NoteEditorDef.update(($) => {
  const attempt = savingToLeave($.model.leave);
  return attempt === null ? $.model : $.combine(leaveFor(attempt));
});

const askAfterFailedSave = NoteEditorDef.update(($) => {
  const attempt = savingToLeave($.model.leave);
  if (attempt === null) return $.model;
  return $.combine(
    $.props.deleting ? leaveFor(attempt) : askBeforeLeaving(attempt)
  );
});

const leaveWithoutSaving = NoteEditorDef.update(($) => {
  const attempt = askingToLeave($.model.leave);
  return attempt === null
    ? $.model
    : $.evolve({ leave: Leave.Discarded() }).run(retry(attempt));
});

const statusText = (status: SaveStatus) =>
  ({
    saving: t("statusSaving"),
    offline: t("statusOffline"),
    notSaved: t("statusNotSaved"),
    unsaved: t("statusUnsaved"),
    tagNotAdded: t("statusTagNotAdded"),
    saved: t("statusSaved"),
  })[status];

const saveOnShortcut = ({
  ctrl,
  key,
  meta,
}: {
  readonly key: string;
  readonly ctrl: boolean;
  readonly meta: boolean;
}) =>
  (ctrl || meta) && key === "s" ? NoteEditorMessage.RequestedSave() : undefined;

const statusLine = (h: H, status: SaveStatus) =>
  h.p
    .attr("role", "status")
    .class(sx(styles.status))
    .children(
      h.span
        .key(status)
        .class(sx(styles.statusText))
        .children(statusText(status))
    );

const problemPanel = (h: H, problem: SaveProblem | null) =>
  problem !== null && SaveProblemPanel(h, problem);

const saveBar = (h: H, model: NoteEditorModel) =>
  h.div.class(sx(styles.saveBar)).children(
    pendingButton(h, "primary", {
      label: t("save"),
      pending: model.saving,
      unavailable: !canSave(model),
    }).attr("type", "submit"),
    statusLine(h, saveStatus(model)),
    h.div.attr("aria-hidden", "true").class(sx(styles.saveFade)),
    h.div.attr("aria-hidden", "true").class(sx(styles.saveRule))
  );

const editForm = (h: H, model: NoteEditorModel, colors: TagColors) =>
  h.form
    .ref(EditFormRef)
    .attr("aria-label", t("formLabel"))
    .attr("tabindex", "-1")
    .class(sx(styles.form))
    .on("submit", NoteEditorMessage.RequestedSave())
    .children(
      TextField(h, {
        key: "title",
        label: t("titleLabel"),
        value: model.title,
        error: titleProblemText(titleProblem(model.title)),
        onUpdate: (title) => NoteEditorMessage.UpdatedTitle({ title }),
        ref: TitleRef,
        refusals: model.titleRefusals,
      }),
      TextAreaField(h, {
        key: "body",
        label: t("bodyLabel"),
        value: model.body,
        error: null,
        onUpdate: (body) => NoteEditorMessage.UpdatedBody({ body }),
        onKeyDown: saveOnShortcut,
      }),
      TagsField(h, model, colors),
      saveBar(h, model)
    );

export const NoteEditorNoDeps = NoteEditorDef.make({
  init: ($) => ({
    ...draftFrom($.props.note),
    tagInput: "",
    tagsOpen: false,
    titleRefusals: 0,
    tagRefusals: 0,
    edits: 0,
    saving: false,
    online: true,
    problem: null,
    leave: null,
  }),
  update: {
    UpdatedTitle: ($, { title }) =>
      $.evolve({ title, edits: increment, leave: null }),
    UpdatedBody: ($, { body }) =>
      $.evolve({ body, edits: increment, leave: null }),
    UpdatedTagInput: ($, { value }) =>
      $.evolve({ tagInput: value, leave: null }),
    SubmittedTag: ($) => $.combine(stay, addTag),
    PickedTags: ($, { tags }) =>
      $.evolve({ ...pickTags($.model, tags), edits: increment, leave: null }),
    ToggledTagList: ($, { open }) => $.evolve({ tagsOpen: open }),
    RequestedSave: ($) => $.combine(stay, refuseBadTitle, requestSave),
    SucceededSaveNote: ($, { note }) =>
      $.combine(($) => $.evolve({ base: note, saving: false }), leaveAfterSave),
    FailedSaveNote: ($, { problem }) =>
      $.combine(
        ($) => $.evolve({ saving: false, problem }),
        askAfterFailedSave
      ),
    ClickedKeepMine: ($) => $.combine(stay, keepMine),
    ClickedTakeTheirs: ($) => $.combine(stay, useSaved),
    AttemptedLeave: ($, { attempt }) => $.combine(leaveFor(attempt)),
    ClickedStay: ($) =>
      $.evolve({ leave: null }).run(HtmlCommand.focus(EditFormRef, silent)),
    ClickedLeaveWithoutSaving: leaveWithoutSaving,
    ReceivedNote: ($, { note }) =>
      takesNewer($.model, note) ? $.evolve(draftFrom(note)) : $.model,
    ChangedConnectivity: ($, { online }) =>
      online && !$.model.online
        ? $.combine(($) => $.evolve({ online }), reconnect)
        : $.evolve({ online }),
  },
  subscriptions: ({ model, props }) => [
    HtmlSubscription.onConnectivity((online) =>
      NoteEditorMessage.ChangedConnectivity({ online })
    ),
    props.note.version > model.base.version &&
      Subscription.make("newer-note", props.note.version, () =>
        Stream.make(NoteEditorMessage.ReceivedNote({ note: props.note }))
      ),
    canAutosave(model, props.deleting) &&
      Subscription.make("autosave", model.edits, () =>
        Stream.fromEffect(
          Effect.as(
            Effect.sleep(autosaveDelay),
            NoteEditorMessage.RequestedSave()
          )
        )
      ),
    blocksLeaving(model, props.deleting) &&
      Router.blocked("note-editor", (attempt) =>
        NoteEditorMessage.AttemptedLeave({ attempt })
      ),
  ],
  view: (h, model) =>
    h.div
      .class(sx(styles.root))
      .children(
        askingToLeave(model.leave) !== null &&
          LeavePrompt(h, unsaved(model) ?? "changes"),
        problemPanel(h, shownProblem(model)),
        editForm(h, model, h.props.colors ?? {})
      ),
});

export const NoteEditor = NoteEditorNoDeps.pipe(
  Component.provide(SaveNote.layer)
);

const forcedColors = "@media (forced-colors: active)";
// How far a field's focus ring reaches past its edge: its width plus offset.
const ring = `calc(${focus.width} + 1px)`;
const fade = `calc(${space.lg} - ${ring})`;

const statusChange = stylex.keyframes({
  from: { opacity: 0.4, transform: "translateY(2px)" },
  to: { opacity: 1, transform: "none" },
});

const styles = stylex.create({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: space.lg,
  },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: space.lg,
    outline: "none",
  },
  saveBar: {
    position: "sticky",
    bottom: 0,
    display: "flex",
    alignItems: "center",
    gap: space.md,
    paddingTop: {
      default: `calc(${space.md} + 1px)`,
      [forcedColors]: space.md,
    },
    paddingBottom: space.md,
    borderTopWidth: { default: 0, [forcedColors]: 1 },
    borderTopStyle: "solid",
    borderTopColor: color.border,
    backgroundColor: color.surface,
  },
  // The fade and the bar's background are one image behind the bar's
  // contents, so fractional zoom can't round a sliver of the form between
  // them. Its outset covers a field's focus ring beside the bar without
  // widening the page. It fills the form's gap below a focus ring, so it only
  // covers the form while the bar is stuck over it. In forced colours it's
  // plain Canvas beside the bar, under its border, kept so every engine
  // still draws it.
  saveFade: {
    forcedColorAdjust: "none",
    position: "absolute",
    zIndex: -1,
    top: { default: `calc(-1 * ${fade})`, [forcedColors]: 0 },
    bottom: 0,
    insetInline: 0,
    borderImageSource: {
      default: `linear-gradient(to bottom, transparent, ${color.surface} ${fade})`,
      [forcedColors]: "linear-gradient(Canvas, Canvas)",
    },
    borderImageSlice: "0 fill",
    borderImageOutset: `0 ${ring}`,
    pointerEvents: "none",
  },
  // On the fade's opaque end, so rounding it can only show the bar.
  saveRule: {
    display: { default: null, [forcedColors]: "none" },
    position: "absolute",
    top: 0,
    insetInline: 0,
    height: 1,
    backgroundColor: color.border,
  },
  status: {
    margin: 0,
    fontSize: fontSize.sm,
    color: color.textMuted,
  },
  statusText: {
    animationName: {
      default: statusChange,
      "@media (prefers-reduced-motion: reduce)": "none",
    },
    animationDuration: "180ms",
    animationTimingFunction: "ease-out",
  },
});
