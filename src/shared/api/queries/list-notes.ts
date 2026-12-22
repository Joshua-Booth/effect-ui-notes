import { Effect, Option, Schema } from "effect";
import { Query } from "effect/ui";

import { NotesCursor, NotesPage } from "../contract.ts";
import { ApiUnavailable } from "../errors.ts";
import { Notes } from "../notes.ts";
import { NotesTag } from "../tags.ts";

export class ListNotes extends Query.InfiniteService<ListNotes>()(
  "notes/ListNotes",
  {
    args: {
      tag: Schema.optional(Schema.String),
      search: Schema.optional(Schema.String),
    },
    page: NotesPage,
    items: (page) => page.notes,
    key: (note) => note.id,
    cursor: NotesCursor,
    next: (lastPage) => Option.fromNullishOr(lastPage.next),
    error: ApiUnavailable,
    staleTime: "30 seconds",
    tags: [NotesTag],
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      return ({ tag, search }, after) =>
        notes.list({ tag, search, after: Option.getOrUndefined(after) });
    })
  );
}
