import { ShowToast, UpdateToast } from "#shared/ui";

import { deletedNoteToastId } from "../model/deleted-note.ts";
import { t } from "./copy.ts";

// The note has left the list already, so the toast says it's deleted while the
// server is still deleting it.
export const deletingNoteToast = (id: string, title: string) =>
  ShowToast.make({
    toast: {
      id: deletedNoteToastId(id),
      title: t("deleted", { title }),
      type: "loading",
    },
  });

export const deletedNoteToast = (id: string) =>
  UpdateToast.make({ toast: { id: deletedNoteToastId(id), type: undefined } });

// Shown again if it was dismissed while the delete ran, as the note is back.
export const deleteFailedToast = (id: string, title: string) =>
  ShowToast.make({
    toast: {
      id: deletedNoteToastId(id),
      title: t("failed", { title }),
      type: "error",
    },
  });
