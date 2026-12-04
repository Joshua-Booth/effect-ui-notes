import { Match, Option } from "effect";

import type { ApiUnavailable, NoteNotFound } from "#shared/api";

export type LoadProblem = "notFound" | "unavailable" | "failed";

export const loadProblem = (
  error: Option.Option<NoteNotFound | ApiUnavailable>
): LoadProblem =>
  Option.match(error, {
    onNone: (): LoadProblem => "failed",
    onSome: (found) =>
      Match.valueTags(found, {
        NoteNotFound: (): LoadProblem => "notFound",
        ApiUnavailable: (): LoadProblem => "unavailable",
      }),
  });

export type ShownLoadProblem = LoadProblem | "offline";

// Offline, an unreachable server is expected, and the note loads by itself
// on reconnect, so there's nothing to retry.
export const whileOffline = (
  problem: LoadProblem,
  online: boolean
): ShownLoadProblem =>
  online || problem !== "unavailable" ? problem : "offline";
