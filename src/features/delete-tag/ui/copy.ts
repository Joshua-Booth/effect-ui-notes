import { defineNamespace } from "#shared/i18n";

export const en = {
  question: "Delete the tag “{{tag}}”?",
  count_one: "{{count, number}} note has this tag. The note won't be deleted.",
  count_other:
    "{{count, number}} notes have this tag. The notes won't be deleted.",
  confirm: "Delete",
  cancel: "Cancel",
  failed: "Couldn't delete the tag “{{tag}}”. Try again.",
  deleted: "Deleted the tag “{{tag}}”.",
  undo: "Undo",
  undoFailed: "Couldn't put the tag back. Try again.",
} as const;

declare module "i18next" {
  interface ResourceNamespaceMap {
    "features/delete-tag": typeof en;
  }
}

export const t = defineNamespace("features/delete-tag", en);
