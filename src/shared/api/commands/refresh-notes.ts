import { Effect } from "effect";
import { Command } from "effect/ui";

import { NotesTag } from "../tags.ts";

export class RefreshNotes extends Command.Service<RefreshNotes>()(
  "notes/RefreshNotes",
  {
    invalidates: () => [NotesTag],
  }
) {
  static readonly layer = this.toLayer(Effect.succeed(() => Effect.void));
}
