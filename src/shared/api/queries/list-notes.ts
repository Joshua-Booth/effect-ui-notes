import { Effect, Schema } from "effect";
import { Query } from "effect/ui";

import { Note } from "../contract.ts";
import { ApiUnavailable } from "../errors.ts";
import { Notes } from "../notes.ts";
import { NotesTag } from "../tags.ts";

export class ListNotes extends Query.Service<ListNotes>()("notes/ListNotes", {
  args: { tag: Schema.optional(Schema.String) },
  success: Schema.Array(Note),
  error: ApiUnavailable,
  staleTime: "30 seconds",
  tags: [NotesTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      return ({ tag }) => notes.list({ tag });
    })
  );
}
