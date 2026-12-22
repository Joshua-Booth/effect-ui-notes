import * as stylex from "@stylexjs/stylex";
import { Effect, Schema, Stream } from "effect";
import { Command, Component, Router, Subscription } from "effect/ui";
import { Html, HtmlCommand, HtmlSubscription } from "effect/ui/html";

import { titleProblem, titleProblemText } from "#entities/note";
import { TagColors } from "#entities/tag";

import { Note, type NoteDraft } from "#shared/api";
import { color, focus, fontSize, space } from "#shared/tokens.stylex";
import { pendingButton, sx, TextAreaField, TextField } from "#shared/ui";

import { SaveNote } from "../api/save-note.ts";
import { autosaveDelay } from "../config/autosave.ts";
import {
  blocksLeaving,
  canAutosave,
  canSave,
  draftFrom,
  isOwnSave,
  leaveStep,
  NoteEditorModel,
  pendingTagProblem,
  pickTags,
  type SaveStatus,
  saveStatus,
  shownProblem,
  takesNewer,
  takesOwnSave,
  toDraft,
  unsaved,
  withLost,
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
    ? $.evolve({ saving: true, reconnected: false, problem: null }).run(
        SaveNote.make({ id: $.model.base.id, draft: toDraft($.model) })
      )
    : $.model
);

const rebaseOn = (note: Note) =>
  NoteEditorDef.update(($) =>
    $.evolve({ base: note, lost: [], problem: null })
  );

const keepMine = NoteEditorDef.update(($) => {
  const current = conflictingNote($.model.problem);
  return current === null ? $.model : $.combine(rebaseOn(current), requestSave);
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

const finishAskedLeave = NoteEditorDef.update(($) => {
  const attempt = askingToLeave($.model.leave);
  return attempt === null ? $.model : $.combine(leaveFor(attempt));
});

// Back online, the editor saves what it couldn't, and finishes a leave the
// user started while offline, as it would have had the save gone through.
const reconnect = NoteEditorDef.update(($) =>
  $.combine(
    askingToLeave($.model.leave) === null ? requestSave : finishAskedLeave
  )
);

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

const saveAgain = NoteEditorDef.update(($) =>
  $.combine(
    canSave($.model) && !$.props.deleting ? requestSave : askAfterFailedSave
  )
);

// The server already has an earlier save of this draft, so only what was typed
// since is left to save.
const saveTheRest = NoteEditorDef.update(($) =>
  $.combine(
    savingToLeave($.model.leave) === null ? requestSave : leaveAfterSave
  )
);

const failSave = (draft: NoteDraft, problem: SaveProblem) =>
  NoteEditorDef.update(($) => {
    const { lost, reconnected } = $.model;
    const settled = NoteEditorDef.update(($) =>
      $.evolve({
        saving: false,
        reconnected: false,
        lost: withLost(lost, draft, problem),
        problem,
      })
    );
    const current = conflictingNote(problem);
    if (current !== null && isOwnSave($.model, current))
      return $.combine(settled, rebaseOn(current), saveTheRest);
    // The save may have been sent before the connection came back.
    return $.combine(
      settled,
      reconnected && problem._tag === "Unavailable"
        ? saveAgain
        : askAfterFailedSave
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
    reconnected: false,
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
      $.combine(
        ($) => $.evolve({ saving: false, reconnected: false }),
        rebaseOn(note),
        leaveAfterSave
      ),
    FailedSaveNote: ($, { draft, problem }) =>
      $.combine(failSave(draft, problem)),
    ClickedKeepMine: ($) => $.combine(stay, keepMine),
    ClickedTakeTheirs: ($) => $.combine(stay, useSaved),
    AttemptedLeave: ($, { attempt }) => $.combine(leaveFor(attempt)),
    ClickedStay: ($) =>
      $.evolve({ leave: null }).run(HtmlCommand.focus(EditFormRef, silent)),
    ClickedLeaveWithoutSaving: leaveWithoutSaving,
    ReceivedNote: ($, { note }) => {
      if (takesOwnSave($.model, note))
        return $.combine(rebaseOn(note), finishAskedLeave);
      return takesNewer($.model, note) ? $.evolve(draftFrom(note)) : $.model;
    },
    ChangedConnectivity: ($, { online }) =>
      online && !$.model.online
        ? $.combine(
            ($) => $.evolve({ online, reconnected: $.model.saving }),
            reconnect
          )
        : $.evolve({ online, reconnected: online && $.model.reconnected }),
  },
  subscriptions: ({ model, props }) => [
    HtmlSubscription.onConnectivity((online) =>
      NoteEditorMessage.ChangedConnectivity({ online })
    ),
    // It ends once it has sent the note, so it starts only when the editor
    // would take it.
    (takesOwnSave(model, props.note) || takesNewer(model, props.note)) &&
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
const formGap = space.lg;
const ruleWidth = "1px";
const fieldOutlineOffset = "1px";
const focusRingReach = `calc(${focus.width} + ${fieldOutlineOffset})`;
const fadeHeight = `calc(${formGap} - ${focusRingReach})`;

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
    gap: formGap,
    outline: "none",
  },
  saveBar: {
    position: "sticky",
    bottom: 0,
    display: "flex",
    alignItems: "center",
    gap: space.md,
    paddingTop: {
      default: `calc(${space.md} + ${ruleWidth})`,
      [forcedColors]: space.md,
    },
    paddingBottom: space.md,
    borderTopWidth: { default: 0, [forcedColors]: ruleWidth },
    borderTopStyle: "solid",
    borderTopColor: color.border,
    backgroundColor: color.surface,
  },
  saveFade: {
    // Firefox skips border-image in forced colours unless the element opts out.
    forcedColorAdjust: "none",
    position: "absolute",
    zIndex: -1,
    top: { default: `calc(-1 * ${fadeHeight})`, [forcedColors]: 0 },
    // At fractional zoom, browsers can round two touching boxes to different
    // device pixels and leave a gap between them.
    bottom: 0,
    insetInline: 0,
    borderImageSource: {
      default: `linear-gradient(to bottom, transparent, ${color.surface} ${fadeHeight})`,
      [forcedColors]: "linear-gradient(Canvas, Canvas)",
    },
    borderImageSlice: "0 fill",
    // border-image-outset paints outside the box without adding scroll overflow.
    borderImageOutset: `0 ${focusRingReach}`,
    pointerEvents: "none",
  },
  saveRule: {
    display: { default: null, [forcedColors]: "none" },
    position: "absolute",
    top: 0,
    insetInline: 0,
    height: ruleWidth,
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
