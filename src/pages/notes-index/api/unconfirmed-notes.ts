import { Context, Effect, Layer, Option, Schema } from "effect";
import { KeyValueStore } from "effect/persistence";
import { Command } from "effect/ui";

const key = "notes:unconfirmed";
const storageErrors = ["KeyValueStoreError", "SchemaError"] as const;

const UnconfirmedNote = Schema.Struct({
  id: Schema.String,
  tag: Schema.NullOr(Schema.String),
  title: Schema.String,
});
type UnconfirmedNote = typeof UnconfirmedNote.Type;

// A create can land without its answer coming back. Its id is kept until the
// user knows the note was made, so that asking for the same note again gets that
// one back instead of making a second.
export class UnconfirmedNotes extends Context.Service<
  UnconfirmedNotes,
  {
    idOf(tag: string | null, title: string): Effect.Effect<string | undefined>;
    add(note: UnconfirmedNote): Effect.Effect<void>;
    confirm(id: string): Effect.Effect<void>;
  }
>()("notes/UnconfirmedNotes") {
  static readonly layer = Layer.effect(
    UnconfirmedNotes,
    Effect.gen(function* () {
      const store = KeyValueStore.toSchemaStore(
        yield* KeyValueStore.KeyValueStore,
        Schema.Array(UnconfirmedNote)
      );
      const all = store.get(key).pipe(
        Effect.map(Option.getOrElse(() => [])),
        Effect.catchTag(storageErrors, () => Effect.succeed([]))
      );
      const others = (id: string) =>
        Effect.map(all, (notes) => notes.filter((note) => note.id !== id));
      const save = (notes: ReadonlyArray<UnconfirmedNote>) =>
        store
          .set(key, notes)
          .pipe(Effect.catchTag(storageErrors, () => Effect.void));

      return UnconfirmedNotes.of({
        idOf: (tag, title) =>
          Effect.map(
            all,
            (notes) =>
              notes.find((note) => note.tag === tag && note.title === title)?.id
          ),
        add: (note) =>
          Effect.flatMap(others(note.id), (notes) => save([...notes, note])),
        confirm: (id) => Effect.flatMap(others(id), save),
      });
    })
  );
}

export class ConfirmNote extends Command.Service<ConfirmNote>()(
  "notes/ConfirmNote",
  { args: { id: Schema.String } }
) {
  static readonly layer = this.toLayer(
    Effect.map(
      UnconfirmedNotes,
      (unconfirmed) =>
        ({ id }) =>
          unconfirmed.confirm(id)
    )
  );
}
