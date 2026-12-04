import { Effect, Match, Schema } from "effect";
import { Command } from "effect/ui";

import { Notes, NotesTag } from "#shared/api";
import { onDefect } from "#shared/lib";

import { UndoDeleteNoteMessage } from "../model/messages.ts";

export class RestoreNote extends Command.Service<RestoreNote>()(
  "notes/RestoreNote",
  {
    args: { id: Schema.String },
    success: UndoDeleteNoteMessage,
    invalidates: () => [NotesTag],
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      return ({ id }) =>
        notes.restore(id).pipe(
          Effect.match({
            onSuccess: () => UndoDeleteNoteMessage.SucceededRestoreNote(),
            onFailure: (error) =>
              UndoDeleteNoteMessage.FailedRestoreNote({
                problem: Match.valueTags(error, {
                  NoteNotFound: () => "gone" as const,
                  ApiUnavailable: () => "unavailable" as const,
                }),
              }),
          }),
          onDefect(
            UndoDeleteNoteMessage.FailedRestoreNote({ problem: "unavailable" })
          )
        );
    })
  );
}
