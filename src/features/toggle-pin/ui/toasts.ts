import { CloseToast, ShowToast } from "#shared/ui";

import { t } from "./copy.ts";

const pinFailedToastId = (id: string) => `pin-failed:${id}`;

export const pinFailedToast = (id: string) =>
  ShowToast.make({
    toast: { id: pinFailedToastId(id), title: t("failed"), type: "error" },
  });

export const closePinFailedToast = (id: string) =>
  CloseToast.make({ id: pinFailedToastId(id) });
