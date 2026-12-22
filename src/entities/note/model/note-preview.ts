import { Option, Schema } from "effect";
import { Atom } from "effect/reactivity";
import { UiAtom } from "effect/ui";

import { NoteSummary } from "#shared/api";

export const NotePreview = UiAtom.share(
  Atom.make<Option.Option<NoteSummary>>(Option.none()).pipe(Atom.keepAlive),
  { name: "NotePreview", schema: Schema.Option(NoteSummary) }
);
