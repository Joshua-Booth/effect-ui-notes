import { normalizeTag } from "#shared/api";
import { CloseToast, ShowToast } from "#shared/ui";

import { t } from "./copy.ts";

const createFailedToastId = (tag: string | null) =>
  `create-failed:${tag ?? ""}`;

export const createFailedToast = (tag: string | null, title: string) =>
  ShowToast.make({
    toast: {
      id: createFailedToastId(tag),
      title: t("createFailedElsewhere", { title }),
      type: "error",
    },
  });

export const closeCreateFailedToast = (tag: string | null) =>
  CloseToast.make({ id: createFailedToastId(tag) });

export const tagColorFailedToast = (tag: string) =>
  ShowToast.make({
    toast: {
      id: `tag-color-failed:${normalizeTag(tag)}`,
      title: t("tagColorFailed"),
      type: "error",
    },
  });
