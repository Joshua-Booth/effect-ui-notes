import { defineNamespace } from "#shared/i18n";

export const en = {
  heading: "Edit “{{title}}”",
  allNotes: "All notes",
  breadcrumb: "Breadcrumb",
  statusSaving: "Saving…",
  statusNotSaved: "Not saved",
  statusOffline: "Offline. Saves when you're back online.",
  statusUnsaved: "Unsaved changes",
  statusTagNotAdded: "Tag not added yet",
  statusSaved: "All changes saved",
  formLabel: "Edit note",
  titleLabel: "Title",
  bodyLabel: "Note",
  tagsLabel: "Tags",
  tagPlaceholder: "Add a tag",
  tagSuggestions: "Tag suggestions",
  createTag: "Create “{{tag}}”",
  tagsHint: "Type a name to make a new tag.",
  tagRemoved: "removed",
  closeTagList: "Close the tag list",
  save: "Save",
  tryAgain: "Try again",
  conflictTitle:
    "This note changed on another device or tab while you were editing.",
  savedVersion: "The saved version:",
  noText: "No text",
  noTags: "No tags",
  keepMine: "Keep my version",
  useSaved: "Use the saved version",
  deletedTitle:
    "This note was deleted on another device or tab, so your changes can't be saved.",
  deletedHint:
    "If you've brought it back, try again. If not, copy anything you want to keep before you leave this page.",
  backToAll: "Back to all notes",
  leaveChanges: "Your changes aren't saved.",
  leaveChangesHint: "If you leave now, you'll lose them.",
  leaveTag: "The tag you typed hasn't been added.",
  leaveTagHint: "If you leave now, you'll lose it.",
  stay: "Stay",
  leaveWithoutSaving: "Leave without saving",
  unavailableTitle: "Couldn't reach the server. Your changes are still here.",
  failedTitle:
    "Something went wrong while saving. Your changes are still here.",
  loading: "Loading note…",
  loadingTitle: "Loading note",
  notFoundHeading: "Note not found",
  unavailableHeading: "Note unavailable",
  notFound: "This note doesn't exist. It may have been deleted.",
  loadUnavailable: "Couldn't reach the server to load this note.",
  loadFailed: "Something went wrong loading this note.",
  offlineHeading: "You're offline",
  loadOffline: "This note will open when you're back online.",
} as const;

declare module "i18next" {
  interface ResourceNamespaceMap {
    "pages/note": typeof en;
  }
}

export const t = defineNamespace("pages/note", en);
