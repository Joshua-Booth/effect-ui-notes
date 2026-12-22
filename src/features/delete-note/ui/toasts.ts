import { ShowToast, UpdateToast } from "#shared/ui";

import { t } from "./copy.ts";

// The note has left the list already, so the toast says it's deleted while the
// server is still deleting it. The `loading` type holds its timer until then.
export const deletingNoteToast = (toastId: string, title: string) =>
  ShowToast.make({
    toast: { id: toastId, title: t("deleted", { title }), type: "loading" },
  });

export const deletedNoteToast = (toastId: string) =>
  UpdateToast.make({ toast: { id: toastId, type: undefined } });

// Shown again if it was dismissed while the delete ran, as the note is back.
export const deleteFailedToast = (toastId: string, title: string) =>
  ShowToast.make({
    toast: { id: toastId, title: t("failed", { title }), type: "error" },
  });

export const undoFailedToast = (
  toastId: string,
  title: string,
  outcome: "failed" | "gone"
) =>
  ShowToast.make({
    toast: {
      id: toastId,
      title: t("deleted", { title }),
      description: outcome === "gone" ? t("undoGone") : t("undoFailed"),
      timeout: 0,
      type: "error",
    },
  });
