import { ShowToast } from "#shared/ui";

import { t } from "./copy.ts";

export const pinFailedToast = (id: string) =>
  ShowToast.make({
    toast: { id: `pin-failed:${id}`, title: t("failed"), type: "error" },
  });
