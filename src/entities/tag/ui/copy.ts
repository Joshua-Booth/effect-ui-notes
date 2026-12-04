import { defineNamespace } from "#shared/i18n";

export const en = {
  empty: "Type a tag first.",
  tooLong: "Keep each tag to {{max}} characters or fewer.",
  tooMany: "A note can have up to {{max}} tags.",
  remove: "Remove tag {{tag}}",
} as const;

declare module "i18next" {
  interface ResourceNamespaceMap {
    "entities/tag": typeof en;
  }
}

export const t = defineNamespace("entities/tag", en);
