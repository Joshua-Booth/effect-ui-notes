import { Option, Schema } from "effect";
import { Atom } from "effect/reactivity";
import { UiAtom } from "effect/ui";

import { Note } from "#shared/api";

export const NotePreview = UiAtom.share(
  Atom.make<Option.Option<Note>>(Option.none()).pipe(Atom.keepAlive),
  { name: "NotePreview", schema: Schema.Option(Note) }
);
