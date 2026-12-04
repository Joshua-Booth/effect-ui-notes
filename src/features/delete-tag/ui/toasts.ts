import { ShowToast } from "#shared/ui";

import { deletedTagToastId } from "../model/deleted-tag.ts";
import { DeleteTagResult } from "../model/messages.ts";
import { t } from "./copy.ts";

const deletedTagToast = (tag: string, ids: ReadonlyArray<string>) =>
  ShowToast.make({
    toast: {
      id: deletedTagToastId({ tag, ids }),
      title: t("deleted", { tag }),
    },
  });

const deleteTagFailedToast = (tag: string) =>
  ShowToast.make({
    toast: {
      id: `delete-tag-failed:${tag}`,
      title: t("failed", { tag }),
      type: "error",
    },
  });

// A tag no note had any more leaves nothing to undo, so it gets no toast.
export const deleteTagToasts = (tag: string, result: DeleteTagResult) =>
  DeleteTagResult.match(result, {
    SucceededDeleteTag: ({ ids }) =>
      ids.length === 0 ? [] : [deletedTagToast(tag, ids)],
    FailedDeleteTag: () => [deleteTagFailedToast(tag)],
  });
