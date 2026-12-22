import { Effect, Match, Option, Schema } from "effect";
import { Command } from "effect/ui";

import { confirmLost, ListNotes, Notes, NotesTag } from "#shared/api";
import { onDefect } from "#shared/lib";

import { withoutNote } from "../model/deleted-note.ts";
import { SetDeletedOutcome } from "../model/outcome.ts";

const refetchBudget = "5 seconds";

const remove = (notes: Notes["Service"], id: string) =>
  notes.delete(id).pipe(
    confirmLost(Effect.as(notes.get(id), Option.none<void>())),
    Effect.catchTag("NoteNotFound", () => Effect.void)
  );

const restore = (notes: Notes["Service"], id: string) =>
  notes.restore(id).pipe(
    confirmLost(
      notes.get(id).pipe(
        Effect.asSome,
        Effect.catchTag("NoteNotFound", () => Effect.succeedNone)
      )
    ),
    Effect.asVoid
  );

export class SetDeleted extends Command.Service<SetDeleted>()(
  "notes/SetDeleted",
  {
    args: { id: Schema.String, deleted: Schema.Boolean },
    success: SetDeletedOutcome,
    // One request at a time for each note, in order, so an Undo never reaches
    // the server before the delete it undoes.
    mode: "queue",
    group: ["id"],
    optimistic: ({ id, deleted }) =>
      deleted ? [ListNotes.patchAll(withoutNote(id))] : [],
    invalidates: () => [NotesTag],
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      return ({ id, deleted }) =>
        Effect.suspend(() =>
          deleted ? remove(notes, id) : restore(notes, id)
        ).pipe(
          Effect.match({
            onSuccess: () => "done" as const,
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

// Both report only once the lists have reloaded, so whoever hides the note
// until then never lets a stale copy show it again.
export const deleteNote = (id: string) =>
  SetDeleted.make({ id, deleted: true }).pipe(
    Command.afterRefetch(refetchBudget)
  );

export const restoreNote = (id: string) =>
  SetDeleted.make({ id, deleted: false }).pipe(
    Command.afterRefetch(refetchBudget)
  );
