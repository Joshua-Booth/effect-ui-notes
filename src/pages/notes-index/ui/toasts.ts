import { normalizeTag } from "#shared/api";
import { ShowToast } from "#shared/ui";

import { t } from "./copy.ts";

export const tagColorFailedToast = (tag: string) =>
  ShowToast.make({
    toast: {
      id: `tag-color-failed:${normalizeTag(tag)}`,
      title: t("tagColorFailed"),
      type: "error",
    },
  });
