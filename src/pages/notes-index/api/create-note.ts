import { Effect, Layer, Schema } from "effect";
import { SecureRandom } from "effect/crypto";
import { Command } from "effect/ui";

import { confirmLost, Notes, NotesTag } from "#shared/api";
import { onDefect } from "#shared/lib";

import { CreateNoteResult } from "../model/create-note-result.ts";
import { UnconfirmedNotes } from "./unconfirmed-notes.ts";

export class CreateNote extends Command.Service<CreateNote>()(
  "notes/CreateNote",
  {
    args: { tag: Schema.NullOr(Schema.String), title: Schema.String },
    success: CreateNoteResult,
    invalidates: () => [NotesTag],
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      const unconfirmed = yield* UnconfirmedNotes;
      const random = yield* SecureRandom.SecureRandom;

      const create = (id: string, tag: string | null, title: string) =>
        notes.create(title, tag === null ? [] : [tag], id).pipe(
          confirmLost(
            notes.get(id).pipe(
              Effect.asSome,
              Effect.catchTag("NoteNotFound", () => Effect.succeedNone)
            )
          ),
          Effect.match({
            onSuccess: (note) => CreateNoteResult.SucceededCreateNote({ note }),
            onFailure: () => CreateNoteResult.FailedCreateNote(),
          }),
          onDefect(CreateNoteResult.FailedCreateNote())
        );

      return Effect.fnUntraced(function* ({ tag, title }) {
        const id =
          (yield* unconfirmed.idOf(tag, title)) ?? (yield* random.uuidV4());
        // Kept before it's sent, as a reload can come before the answer.
        yield* unconfirmed.add({ id, tag, title });
        const result = yield* create(id, tag, title);
        // Opening the note meanwhile confirmed it, but now the user is told it
        // failed.
        yield* result._tag === "FailedCreateNote"
          ? unconfirmed.add({ id, tag, title })
          : unconfirmed.confirm(id);
        return result;
      });
    })
  ).pipe(Layer.provide(SecureRandom.layerWebCrypto));
}
