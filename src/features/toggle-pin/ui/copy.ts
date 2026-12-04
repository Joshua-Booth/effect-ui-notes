import { defineNamespace } from "#shared/i18n";

export const en = {
  pin: "Pin {{title}}",
  tip: "Pin",
  failed: "Couldn't update the pin. Try again.",
} as const;

declare module "i18next" {
  interface ResourceNamespaceMap {
    "features/toggle-pin": typeof en;
  }
}

export const t = defineNamespace("features/toggle-pin", en);
