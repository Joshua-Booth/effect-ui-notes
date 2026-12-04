import { Effect, Schema } from "effect";
import { Query } from "effect/ui";

import { TagSummary } from "../contract.ts";
import { ApiUnavailable } from "../errors.ts";
import { Notes } from "../notes.ts";
import { NotesTag } from "../tags.ts";

export class ListTags extends Query.Service<ListTags>()("notes/ListTags", {
  success: Schema.Array(TagSummary),
  error: ApiUnavailable,
  staleTime: "30 seconds",
  tags: [NotesTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      return () => notes.listTags();
    })
  );
}
