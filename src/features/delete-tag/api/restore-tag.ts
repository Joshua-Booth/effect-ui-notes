import { Effect, Option, Schema } from "effect";
import { Command } from "effect/ui";

import { confirmLost, Notes, NotesTag } from "#shared/api";
import { onDefect } from "#shared/lib";

import { RestoreTagOutcome } from "../model/messages.ts";

const refetchBudget = "5 seconds";

export class RestoreTag extends Command.Service<RestoreTag>()(
  "notes/RestoreTag",
  {
    args: { tag: Schema.String, ids: Schema.Array(Schema.String) },
    success: RestoreTagOutcome,
    invalidates: () => [NotesTag],
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      return ({ tag, ids }) =>
        notes.restoreTag(tag, ids).pipe(
          confirmLost(
            Effect.map(
              notes.taggedNotes(tag),
              Option.liftPredicate((tagged) =>
                tagged.ids.some((id) => ids.includes(id))
              )
            )
          ),
          Effect.match({
            onSuccess: () => "done" as const,
            onFailure: () => "failed" as const,
          }),
          onDefect("failed" as const)
        );
    })
  );
}

export const restoreTag = (tag: string, ids: ReadonlyArray<string>) =>
  RestoreTag.make({ tag, ids }).pipe(Command.afterRefetch(refetchBudget));
