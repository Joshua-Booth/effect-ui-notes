import { Html } from "effect/ui/html";
import { Trash2 } from "lucide";

import { TagDot } from "#entities/tag";

import { ActionMenu, type Tip } from "#shared/ui";

import { type TagColorName, tagColorPresets } from "../config/tag-colors.ts";
import { t } from "./copy.ts";

export const TagMenuTrigger = Html.ref("NotesIndexPage.tagMenu", "button");

const colorNames: Record<TagColorName, () => string> = {
  red: () => t("colorRed"),
  orange: () => t("colorOrange"),
  yellow: () => t("colorYellow"),
  green: () => t("colorGreen"),
  blue: () => t("colorBlue"),
  purple: () => t("colorPurple"),
  pink: () => t("colorPink"),
};

const noColor = "none";
const deleteTag = "delete";

interface TagMenuOptions<M> {
  readonly current: string | null;
  readonly open: boolean;
  readonly deleting: boolean;
  readonly tip: Tip<M>;
  readonly onOpen: () => M;
  readonly onClose: () => M;
  readonly onPickColor: (color: string | null) => M;
  readonly onPickDelete: () => M;
}

const colorChoices = <M>(h: Html.H<M>, current: string | null) => [
  {
    value: noColor,
    label: t("noColor"),
    checked: current === null,
    marker: TagDot(h, null),
  },
  ...tagColorPresets.map(({ name, value }) => ({
    value,
    label: colorNames[name](),
    checked: current === value,
    marker: TagDot(h, value),
  })),
];

export const TagMenu = <M>(h: Html.H<M>, options: TagMenuOptions<M>) =>
  ActionMenu(h, {
    key: "tag-menu",
    label: t("tagOptions"),
    open: options.open,
    triggerRef: TagMenuTrigger,
    finalFocus: !options.deleting,
    choices: {
      label: t("colour"),
      options: colorChoices(h, options.current),
    },
    items: [
      { value: deleteTag, label: t("deleteTag"), icon: Trash2, tone: "danger" },
    ],
    tip: options.tip,
    onOpen: options.onOpen,
    onClose: options.onClose,
    onPick: (value) => {
      if (value === deleteTag) {
        return options.onPickDelete();
      }
      return options.onPickColor(value === noColor ? null : value);
    },
  });
