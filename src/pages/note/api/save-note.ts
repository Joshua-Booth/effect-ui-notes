import { Effect, Match, Schema } from "effect";
import { Command } from "effect/ui";

import { NoteDraft, Notes, NotesTag } from "#shared/api";
import { onDefect } from "#shared/lib";

import { NoteEditorMessage } from "../model/messages.ts";
import { SaveProblem } from "../model/save-problem.ts";

export class SaveNote extends Command.Service<SaveNote>()("notes/SaveNote", {
  args: { id: Schema.String, draft: NoteDraft },
  success: NoteEditorMessage,
  invalidates: () => [NotesTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      return ({ draft, id }) =>
        notes.save(id, draft).pipe(
          Effect.match({
            onSuccess: (note) => NoteEditorMessage.SucceededSaveNote({ note }),
            onFailure: (error) =>
              NoteEditorMessage.FailedSaveNote({
                draft,
                problem: Match.valueTags(error, {
                  NoteConflict: ({ current }) =>
                    SaveProblem.Conflict({ current }),
                  NoteNotFound: () => SaveProblem.Deleted(),
                  ApiUnavailable: ({ reason }) =>
                    SaveProblem.Unavailable({ reason }),
                }),
              }),
          }),
          onDefect(
            NoteEditorMessage.FailedSaveNote({
              draft,
              problem: SaveProblem.Failed(),
            })
          )
        );
    })
  );
}
