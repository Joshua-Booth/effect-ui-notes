import type { TitleProblem } from "../model/title.ts";

import { noteTitleMaxLength } from "#shared/api";

import { t } from "./copy.ts";

export const titleProblemText = (problem: TitleProblem | null) => {
  switch (problem) {
    case "empty":
      return t("titleEmpty");
    case "tooLong":
      return t("titleTooLong", { max: noteTitleMaxLength });
    case null:
      return null;
  }
};
