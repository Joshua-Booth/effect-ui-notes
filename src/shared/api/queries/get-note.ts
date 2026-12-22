import { Effect, Schema } from "effect";
import { Query } from "effect/ui";

import { Note, NoteNotFound } from "../contract.ts";
import { ApiUnavailable } from "../errors.ts";
import { Notes } from "../notes.ts";
import { NotesTag } from "../tags.ts";

export class GetNote extends Query.Service<GetNote>()("notes/GetNote", {
  args: { id: Schema.String },
  success: Note,
  error: Schema.Union([NoteNotFound, ApiUnavailable]),
  // Always loaded again on opening, as the list may know of a newer version.
  staleTime: 0,
  tags: [NotesTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      return ({ id }) => notes.get(id);
    })
  );
}
