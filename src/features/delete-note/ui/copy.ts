import { defineNamespace } from "#shared/i18n";

export const en = {
  delete: "Delete {{title}}",
  tip: "Delete",
  failed: "Couldn't delete “{{title}}”. Try again.",
  deleted: "Deleted “{{title}}”.",
  undo: "Undo",
  undoFailed: "Couldn't bring the note back. Try again.",
  undoGone: "This note can't be brought back.",
} as const;

declare module "i18next" {
  interface ResourceNamespaceMap {
    "features/delete-note": typeof en;
  }
}

export const t = defineNamespace("features/delete-note", en);
