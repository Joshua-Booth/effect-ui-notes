import { defineNamespace } from "#shared/i18n";

export const en = {
  documentTitle: "All notes",
  documentTitleTagged: "Tagged {{tag}}",
  heading: "All notes",
  headingTagged: "Notes tagged “{{tag}}”",
  tagOptions: "Tag options",
  actionsTip: "Actions",
  colour: "Colour",
  noColor: "No colour",
  colorRed: "Red",
  colorOrange: "Orange",
  colorYellow: "Yellow",
  colorGreen: "Green",
  colorBlue: "Blue",
  colorPurple: "Purple",
  colorPink: "Pink",
  deleteTag: "Delete tag…",
  tagColorFailed: "Couldn't save the tag colour. Try again.",
  newNote: "New note",
  newNoteTitle: "New note title",
  create: "Create note",
  createFailed:
    "Couldn't create the note. Check your connection, then try again.",
  createFailedElsewhere:
    "Couldn't create “{{title}}”. Try again from the list.",
  search: "Search notes",
  found_one: "{{count, number}} note found",
  found_other: "{{count, number}} notes found",
  foundMany: "More than {{count, number}} notes found",
  loading: "Loading notes…",
  failed: "Couldn't load your notes. Check your connection, then try again.",
  refreshFailed:
    "Couldn't refresh your notes, so this list may be out of date.",
  tryAgain: "Try again",
  showMore: "Show more",
  moreFailed: "Couldn't load more notes.",
  empty: "No notes yet. Give your first one a title above.",
  emptyTagged: "No notes are tagged “{{tag}}”.",
  emptySearch: "No notes match “{{search}}”.",
  allNotes: "All notes",
  matchingNotes: "Notes matching “{{search}}”",
  pinned: "Pinned",
  others: "Other notes",
  moreTags_one: "+{{count, number}} more",
  moreTags_other: "+{{count, number}} more",
  actions: "Actions for {{title}}",
  pin: "Pin",
  unpin: "Unpin",
  delete: "Delete",
} as const;

declare module "i18next" {
  interface ResourceNamespaceMap {
    "pages/notes-index": typeof en;
  }
}

export const t = defineNamespace("pages/notes-index", en);
