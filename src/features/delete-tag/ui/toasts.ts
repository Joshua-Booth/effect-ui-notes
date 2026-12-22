import { ShowToast } from "#shared/ui";

import { t } from "./copy.ts";

export const deletedTagToast = (toastId: string, tag: string) =>
  ShowToast.make({ toast: { id: toastId, title: t("deleted", { tag }) } });

export const deleteTagFailedToast = (toastId: string, tag: string) =>
  ShowToast.make({
    toast: { id: toastId, title: t("failed", { tag }), type: "error" },
  });

export const undoTagFailedToast = (toastId: string, tag: string) =>
  ShowToast.make({
    toast: {
      id: toastId,
      title: t("deleted", { tag }),
      description: t("undoFailed"),
      timeout: 0,
      type: "error",
    },
  });
