import { Schema } from "effect";

import { titleProblem } from "#entities/note";
import { tagProblem } from "#entities/tag";

import { Note, type NoteDraft, normalizeTag, normalizeTags } from "#shared/api";

import { discarded, Leave } from "./leave.ts";
import { blocksSaving, SaveProblem } from "./save-problem.ts";

export const NoteEditorModel = Schema.Struct({
  base: Note,
  title: Schema.String,
  body: Schema.String,
  tags: Schema.Array(Schema.String),
  tagInput: Schema.String,
  tagsOpen: Schema.Boolean,
  titleRefusals: Schema.Int,
  tagRefusals: Schema.Int,
  edits: Schema.Int,
  saving: Schema.Boolean,
  online: Schema.Boolean,
  problem: Schema.NullOr(SaveProblem),
  leave: Schema.NullOr(Leave),
});
export type NoteEditorModel = typeof NoteEditorModel.Type;

export const draftFrom = (note: Note) => ({
  base: note,
  title: note.title,
  body: note.body,
  tags: note.tags,
});

// A newer copy replaces the draft only while nothing would be lost: no
// edits, no tag being typed, no save running and no problem on screen.
export const takesNewer = (model: NoteEditorModel, note: Note) =>
  note.id === model.base.id &&
  note.version > model.base.version &&
  !isDirty(model) &&
  model.tagInput.trim() === "" &&
  !model.saving &&
  model.problem === null;

const sameTags = (a: ReadonlyArray<string>, b: ReadonlyArray<string>) =>
  a.length === b.length && a.every((tag, index) => tag === b[index]);

export const isDirty = (model: NoteEditorModel) =>
  model.title.trim() !== model.base.title ||
  model.body !== model.base.body ||
  !sameTags(model.tags, model.base.tags);

export const canSave = (model: NoteEditorModel) =>
  !model.saving &&
  !blocksSaving(model.problem) &&
  titleProblem(model.title) === null &&
  isDirty(model);

export const canAutosave = (model: NoteEditorModel, deleting: boolean) =>
  !deleting && model.online && model.problem === null && canSave(model);

export const toDraft = (model: NoteEditorModel): NoteDraft => ({
  title: model.title.trim(),
  body: model.body,
  tags: model.tags,
  version: model.base.version,
});

export const pendingTagProblem = (model: NoteEditorModel) =>
  tagProblem(model.tagInput, model.tags);

export const withTag = (model: NoteEditorModel) => {
  const tag = normalizeTag(model.tagInput);
  return model.tags.includes(tag) ? model.tags : [...model.tags, tag].sort();
};

export const pickTags = (
  model: NoteEditorModel,
  tags: ReadonlyArray<string>
) => {
  const added = tags.length > model.tags.length;
  return {
    tags: normalizeTags(tags),
    tagInput: added ? "" : model.tagInput,
    tagsOpen: added ? false : model.tagsOpen,
  };
};

export const hasPendingTag = (model: NoteEditorModel) => {
  const tag = normalizeTag(model.tagInput);
  return tag !== "" && !model.tags.includes(tag);
};

export type Unsaved = "changes" | "tag";

export const unsaved = (model: NoteEditorModel): Unsaved | null => {
  if (isDirty(model)) return "changes";
  if (hasPendingTag(model)) return "tag";
  return null;
};

export const blocksLeaving = (model: NoteEditorModel, deleting: boolean) =>
  !deleting &&
  !discarded(model.leave) &&
  (model.saving || unsaved(model) !== null);

export type LeaveStep = "leave" | "wait" | "save" | "ask";

export const leaveStep = (
  model: NoteEditorModel,
  deleting: boolean
): LeaveStep => {
  if (deleting) return "leave";
  if (model.saving) return "wait";
  if (canSave(model)) return "save";
  if (unsaved(model) !== null) return "ask";
  return "leave";
};

export type SaveStatus =
  | "saving"
  | "offline"
  | "notSaved"
  | "unsaved"
  | "tagNotAdded"
  | "saved";

const waitsForConnection = (model: NoteEditorModel) =>
  !model.online && isDirty(model) && !blocksSaving(model.problem);

export const saveStatus = (model: NoteEditorModel): SaveStatus => {
  if (model.saving) return "saving";
  if (waitsForConnection(model)) return "offline";
  if (model.problem !== null) return "notSaved";
  if (isDirty(model)) return "unsaved";
  if (hasPendingTag(model)) return "tagNotAdded";
  return "saved";
};

// Offline, a save that couldn't reach the server isn't a problem to fix: the
// status says it will save on reconnect, and it does.
export const shownProblem = ({ online, problem }: NoteEditorModel) =>
  online || problem === null
    ? problem
    : SaveProblem.match(problem, {
        Conflict: () => problem,
        Deleted: () => problem,
        Unavailable: () => null,
        Failed: () => problem,
      });
