import { Effect, Match, Schema } from "effect";
import { Command } from "effect/ui";

import { ListNotes, Notes, NotesTag } from "#shared/api";
import { onDefect } from "#shared/lib";

import { withoutNote } from "../model/deleted-note.ts";
import { DeleteNoteResult } from "../model/messages.ts";

const refetchBudget = "5 seconds";

export class DeleteNote extends Command.Service<DeleteNote>()(
  "notes/DeleteNote",
  {
    args: { id: Schema.String },
    success: DeleteNoteResult,
    optimistic: ({ id }) => [ListNotes.patchAll(withoutNote(id))],
    invalidates: () => [NotesTag],
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      return ({ id }) =>
        notes.delete(id).pipe(
          Effect.match({
            onSuccess: () => DeleteNoteResult.SucceededDeleteNote(),
            onFailure: (error) =>
              Match.valueTags(error, {
                NoteNotFound: () => DeleteNoteResult.SucceededDeleteNote(),
                ApiUnavailable: () => DeleteNoteResult.FailedDeleteNote(),
              }),
          }),
          onDefect(DeleteNoteResult.FailedDeleteNote())
        );
    })
  );
}

// Reports only once the lists have reloaded without the note, so whoever hides
// it until then never lets a stale copy show it again.
export const deleteNote = (id: string) =>
  DeleteNote.make({ id }).pipe(Command.afterRefetch(refetchBudget));
