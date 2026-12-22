import { Effect, Match, Option, Schema } from "effect";
import { Command } from "effect/ui";

import { confirmLost, Notes, NotesTag } from "#shared/api";
import { onDefect } from "#shared/lib";

import { PinOutcome } from "../model/pin-request.ts";

const refetchBudget = "5 seconds";

export class SetPinned extends Command.Service<SetPinned>()("notes/SetPinned", {
  args: { id: Schema.String, pinned: Schema.Boolean },
  success: PinOutcome,
  mode: "queue",
  group: ["id"],
  invalidates: () => [NotesTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      return ({ id, pinned }) =>
        notes.setPinned(id, pinned).pipe(
          confirmLost(
            Effect.map(
              notes.get(id),
              Option.liftPredicate((note) => note.pinned === pinned)
            )
          ),
          Effect.match({
            onSuccess: () => "saved" as const,
            onFailure: (error) =>
              Match.valueTags(error, {
                NoteNotFound: () => "gone" as const,
                ApiUnavailable: () => "failed" as const,
              }),
          }),
          onDefect("failed" as const)
        );
    })
  );
}

// Reports only once the notes have reloaded, so whoever shows the pin until
// then never flashes the old one.
export const setPinned = (id: string, pinned: boolean) =>
  SetPinned.make({ id, pinned }).pipe(Command.afterRefetch(refetchBudget));
