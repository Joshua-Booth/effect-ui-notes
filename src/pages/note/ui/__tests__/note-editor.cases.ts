import { DateTime, type Layer } from "effect";
import { Router } from "effect/ui";
import { Case } from "effect/ui/testing";

import { type Note, type NoteDraft, Notes } from "#shared/api";
import { atUrl } from "#shared/testing";

import { Leave } from "../../model/leave.ts";
import { NoteEditorMessage } from "../../model/messages.ts";
import { SaveProblem } from "../../model/save-problem.ts";
import { NoteEditor } from "../note-editor.ts";

export const note: Note = {
  id: "n1",
  title: "Groceries",
  body: "Milk",
  tags: ["shopping"],
  pinned: false,
  version: 1,
  updatedAt: DateTime.makeUnsafe("2026-12-01T09:00:00Z"),
};

export const theirs: Note = {
  ...note,
  body: "Milk, eggs (from my phone)",
  tags: ["shopping", "urgent"],
  version: 2,
  updatedAt: DateTime.makeUnsafe("2026-12-01T09:05:00Z"),
};

export const toIndex: Router.Attempt = {
  _tag: "Navigate",
  href: "/",
  replace: false,
};

export const editorAt = <E, R>(notes: Layer.Layer<Notes, E, R>) =>
  atUrl(`/notes/${note.id}`, notes);

const cleanModel = {
  base: note,
  title: note.title,
  body: note.body,
  tags: note.tags,
  tagInput: "",
  tagsOpen: false,
  titleRefusals: 0,
  tagRefusals: 0,
  edits: 0,
  saving: false,
  lost: [],
  online: true,
  reconnected: false,
  problem: null,
  leave: null,
};

export const oatMilk: NoteDraft = {
  title: note.title,
  body: "Oat milk",
  tags: note.tags,
  version: note.version,
};

const editedModel = { ...cleanModel, body: "Oat milk", edits: 1 };

const colors = {
  shopping: null,
  home: "#2563eb",
  "home office": null,
  reading: "#16a34a",
};

export const NoteEditorCases = Case.make(NoteEditor, {
  clean: {
    props: { note, deleting: false },
    layer: editorAt(Notes.layerMemory([note])),
  },
  edited: {
    props: { note, deleting: false },
    messages: [NoteEditorMessage.UpdatedBody({ body: "Oat milk" })],
    layer: editorAt(Notes.layerMemory([note])),
  },
  knownTags: {
    props: { note, deleting: false, colors },
    layer: editorAt(Notes.layerMemory([note])),
  },
  pickingTags: {
    props: { note, deleting: false, colors },
    model: { ...cleanModel, tagInput: "ho", tagsOpen: true },
    layer: editorAt(Notes.layerMemory([note])),
  },
  offline: {
    props: { note, deleting: false },
    model: { ...editedModel, online: false },
    layer: editorAt(Notes.layerMemory([note])),
  },
  invalidTitle: {
    props: { note, deleting: false },
    messages: [NoteEditorMessage.UpdatedTitle({ title: "   " })],
    layer: editorAt(Notes.layerMemory([note])),
  },
  tagNotAdded: {
    props: { note, deleting: false },
    messages: [NoteEditorMessage.UpdatedTagInput({ value: "urgent" })],
    layer: editorAt(Notes.layerMemory([note])),
  },
  conflict: {
    props: { note, deleting: false },
    model: {
      ...editedModel,
      problem: SaveProblem.Conflict({ current: theirs }),
    },
    layer: editorAt(Notes.layerMemory([theirs])),
  },
  unavailable: {
    props: { note, deleting: false },
    model: {
      ...editedModel,
      problem: SaveProblem.Unavailable({ reason: "Failed to fetch" }),
    },
    layer: editorAt(Notes.layerMemory([note])),
  },
  deleted: {
    props: { note, deleting: false },
    model: { ...editedModel, problem: SaveProblem.Deleted() },
    layer: editorAt(Notes.layerMemory([])),
  },
  broughtBack: {
    props: { note, deleting: false },
    model: { ...editedModel, problem: SaveProblem.Deleted() },
    layer: editorAt(Notes.layerMemory([note])),
  },
  leavePrompt: {
    props: { note, deleting: false },
    model: {
      ...editedModel,
      problem: SaveProblem.Unavailable({ reason: "Failed to fetch" }),
      leave: Leave.Asking({ attempt: toIndex }),
    },
    layer: editorAt(Notes.layerMemory([note])),
  },
  leavePromptTag: {
    props: { note, deleting: false },
    model: {
      ...cleanModel,
      tagInput: "urgent",
      leave: Leave.Asking({ attempt: toIndex }),
    },
    layer: editorAt(Notes.layerMemory([note])),
  },
});
