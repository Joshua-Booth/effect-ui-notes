import type { TagProblem } from "../model/tag.ts";

import { noteTagMaxLength, noteTagsMax } from "#shared/api";

import { t } from "./copy.ts";

export const tagProblemText = (problem: TagProblem | null) => {
  switch (problem) {
    case "empty":
      return t("empty");
    case "tooLong":
      return t("tooLong", { max: noteTagMaxLength });
    case "tooMany":
      return t("tooMany", { max: noteTagsMax });
    case null:
      return null;
  }
};
