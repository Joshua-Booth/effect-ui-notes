import { Effect, Match, Schema } from "effect";
import { Command } from "effect/ui";

import { ListNotes, Notes, NotesTag } from "#shared/api";
import { onDefect } from "#shared/lib";

import { PinButtonMessage } from "../model/messages.ts";
import { withPinned } from "../model/pinned.ts";

export class SetPinned extends Command.Service<SetPinned>()("notes/SetPinned", {
  args: { id: Schema.String, pinned: Schema.Boolean },
  success: PinButtonMessage,
  mode: "queue",
  group: ["id"],
  optimistic: ({ id, pinned }) => [ListNotes.patchAll(withPinned(id, pinned))],
  invalidates: () => [NotesTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      return ({ id, pinned }) =>
        notes.setPinned(id, pinned).pipe(
          Effect.match({
            onSuccess: () => PinButtonMessage.SucceededSetPinned(),
            onFailure: (error) =>
              Match.valueTags(error, {
                NoteNotFound: () => PinButtonMessage.GoneSetPinned(),
                ApiUnavailable: () => PinButtonMessage.FailedSetPinned(),
              }),
          }),
          onDefect(PinButtonMessage.FailedSetPinned())
        );
    })
  );
}
