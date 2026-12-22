import { Schema } from "effect";

import { titleProblem } from "#entities/note";
import { tagProblem } from "#entities/tag";

import { Note, NoteDraft, normalizeTag, normalizeTags } from "#shared/api";

import { discarded, Leave } from "./leave.ts";
import {
  blocksSaving,
  mayHaveLanded,
  needsTheUser,
  SaveProblem,
} from "./save-problem.ts";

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
  // The drafts sent since the base whose answers were lost.
  lost: Schema.Array(NoteDraft),
  online: Schema.Boolean,
  // The connection came back while a save was running.
  reconnected: Schema.Boolean,
  problem: Schema.NullOr(SaveProblem),
  leave: Schema.NullOr(Leave),
});
export type NoteEditorModel = typeof NoteEditorModel.Type;

export const draftFrom = (note: Note) => ({
  base: note,
  title: note.title,
  body: note.body,
  tags: note.tags,
  lost: [],
});

const sameTags = (a: ReadonlyArray<string>, b: ReadonlyArray<string>) =>
  a.length === b.length && a.every((tag, index) => tag === b[index]);

type Content = Pick<NoteDraft, "title" | "body" | "tags">;

const sameContent = (a: Content, b: Content) =>
  a.title === b.title && a.body === b.body && sameTags(a.tags, b.tags);

export const withLost = (
  lost: ReadonlyArray<NoteDraft>,
  draft: NoteDraft,
  problem: SaveProblem
) =>
  mayHaveLanded(problem) && !lost.some((sent) => sameContent(sent, draft))
    ? [...lost, draft]
    : lost;

// The server's next version, with just what was sent, is a save that landed
// without its answer, not somebody else's change.
export const isOwnSave = (model: NoteEditorModel, note: Note) =>
  note.id === model.base.id &&
  note.version === model.base.version + 1 &&
  model.lost.some((draft) => sameContent(draft, note));

export const takesOwnSave = (model: NoteEditorModel, note: Note) =>
  !model.saving && !blocksSaving(model.problem) && isOwnSave(model, note);

// A newer copy replaces the draft only while nothing would be lost: no
// edits, no tag being typed, no save running and no problem on screen.
export const takesNewer = (model: NoteEditorModel, note: Note) =>
  note.id === model.base.id &&
  note.version > model.base.version &&
  !isDirty(model) &&
  model.tagInput.trim() === "" &&
  !model.saving &&
  model.problem === null;

// The server holds the base, or a save that lost its answer. The draft is saved
// only when it matches whichever that is.
export const isDirty = (model: NoteEditorModel) =>
  [model.base, ...model.lost].some(
    (held) => !sameContent(held, toDraft(model))
  );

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
  !model.online && isDirty(model) && !needsTheUser(model.problem);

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
