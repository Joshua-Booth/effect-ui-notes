import { defineNamespace } from "#shared/i18n";

export const en = {
  brand: "Notes",
  titleTemplate: "{{title}} · Notes",
  skipToContent: "Skip to content",
  sidebar: "Sidebar",
  sidebarShortcut: "Ctrl+\\",
  sidebarShortcutApple: "⌘\\",
  notifications: "Notifications",
  dismiss: "Dismiss",
  undo: "Undo",
  offline: "You're offline.",
  offlineDetail: "Changes can't be saved until you reconnect.",
  backOnline: "You're back online.",
} as const;

declare module "i18next" {
  interface ResourceNamespaceMap {
    app: typeof en;
  }
}

export const t = defineNamespace("app", en);
