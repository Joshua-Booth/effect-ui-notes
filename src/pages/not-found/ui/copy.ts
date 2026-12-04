import { defineNamespace } from "#shared/i18n";

export const en = {
  heading: "Page not found",
  text: "There's nothing at this address.",
  backToAll: "Back to all notes",
} as const;

declare module "i18next" {
  interface ResourceNamespaceMap {
    "pages/not-found": typeof en;
  }
}

export const t = defineNamespace("pages/not-found", en);
