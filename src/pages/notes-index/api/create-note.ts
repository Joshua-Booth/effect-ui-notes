import { Effect, Schema } from "effect";
import { Command } from "effect/ui";

import { Notes, NotesTag } from "#shared/api";
import { onDefect } from "#shared/lib";

import { CreateNoteFormMessage } from "../model/messages.ts";

export class CreateNote extends Command.Service<CreateNote>()(
  "notes/CreateNote",
  {
    args: { title: Schema.String, tags: Schema.Array(Schema.String) },
    success: CreateNoteFormMessage,
    invalidates: () => [NotesTag],
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      return ({ title, tags }) =>
        notes.create(title, tags).pipe(
          Effect.match({
            onSuccess: (note) =>
              CreateNoteFormMessage.SucceededCreateNote({ note }),
            onFailure: () => CreateNoteFormMessage.FailedCreateNote(),
          }),
          onDefect(CreateNoteFormMessage.FailedCreateNote())
        );
    })
  );
}
