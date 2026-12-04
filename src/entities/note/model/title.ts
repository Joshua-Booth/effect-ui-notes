import { Schema } from "effect";

import { NoteTitle } from "#shared/api";

const isNoteTitle = Schema.is(NoteTitle);

export type TitleProblem = "empty" | "tooLong";

export const titleProblem = (title: string): TitleProblem | null => {
  const trimmed = title.trim();
  if (isNoteTitle(trimmed)) {
    return null;
  }
  return trimmed === "" ? "empty" : "tooLong";
};
