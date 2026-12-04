import { defineNamespace } from "#shared/i18n";

export const en = {
  label: "Notes by tag",
  heading: "Tags",
  allNotes: "All notes",
  tag_one: "{{tag}}, {{count, number}} note",
  tag_other: "{{tag}}, {{count, number}} notes",
  loading: "Loading tags…",
  failed: "Couldn't load tags.",
  tryAgain: "Load tags again",
  empty: "No tags yet. Add them while editing a note.",
} as const;

declare module "i18next" {
  interface ResourceNamespaceMap {
    "widgets/tag-nav": typeof en;
  }
}

export const t = defineNamespace("widgets/tag-nav", en);
