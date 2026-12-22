import { Effect, Layer, Schema } from "effect";
import { SecureRandom } from "effect/crypto";
import { Command } from "effect/ui";

import { confirmLost, Notes, NotesTag } from "#shared/api";
import { onDefect } from "#shared/lib";

import { CreateNoteFormMessage } from "../model/messages.ts";

export class CreateNote extends Command.Service<CreateNote>()(
  "notes/CreateNote",
  {
    // The browser picks the id, so a retry can ask for the same note. Null asks
    // for a new one.
    args: {
      id: Schema.NullOr(Schema.String),
      title: Schema.String,
      tags: Schema.Array(Schema.String),
    },
    success: CreateNoteFormMessage,
    invalidates: () => [NotesTag],
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      const random = yield* SecureRandom.SecureRandom;

      const create = (id: string, title: string, tags: ReadonlyArray<string>) =>
        notes.create(title, tags, id).pipe(
          confirmLost(
            notes.get(id).pipe(
              Effect.asSome,
              Effect.catchTag("NoteNotFound", () => Effect.succeedNone)
            )
          ),
          Effect.match({
            onSuccess: (note) =>
              CreateNoteFormMessage.SucceededCreateNote({ note }),
            onFailure: () =>
              CreateNoteFormMessage.FailedCreateNote({ id, title, tags }),
          }),
          onDefect(CreateNoteFormMessage.FailedCreateNote({ id, title, tags }))
        );

      return ({ id, title, tags }) =>
        id === null
          ? Effect.flatMap(random.uuidV4(), (made) => create(made, title, tags))
          : create(id, title, tags);
    })
  ).pipe(Layer.provide(SecureRandom.layerWebCrypto));
}
