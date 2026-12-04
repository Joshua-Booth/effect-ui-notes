import { Effect, Match, Schema } from "effect";
import { Command } from "effect/ui";

import { Notes, NotesTag } from "#shared/api";
import { onDefect } from "#shared/lib";

import { UndoDeleteTagMessage } from "../model/messages.ts";

export class RestoreTag extends Command.Service<RestoreTag>()(
  "notes/RestoreTag",
  {
    args: { tag: Schema.String, ids: Schema.Array(Schema.String) },
    success: UndoDeleteTagMessage,
    invalidates: () => [NotesTag],
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      return ({ tag, ids }) =>
        notes.restoreTag(tag, ids).pipe(
          Effect.match({
            onSuccess: () => UndoDeleteTagMessage.SucceededRestoreTag(),
            onFailure: (error) =>
              Match.valueTags(error, {
                ApiUnavailable: () => UndoDeleteTagMessage.FailedRestoreTag(),
              }),
          }),
          onDefect(UndoDeleteTagMessage.FailedRestoreTag())
        );
    })
  );
}
