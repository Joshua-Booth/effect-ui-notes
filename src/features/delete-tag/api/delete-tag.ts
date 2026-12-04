import { Effect, Match, Schema } from "effect";
import { Command } from "effect/ui";

import { ListNotes, ListTags, Notes, NotesTag } from "#shared/api";
import { onDefect } from "#shared/lib";

import { withoutTag, withoutTagOnNotes } from "../model/deleted-tag.ts";
import { DeleteTagResult } from "../model/messages.ts";

const refetchBudget = "5 seconds";

export class DeleteTag extends Command.Service<DeleteTag>()("notes/DeleteTag", {
  args: { tag: Schema.String },
  success: DeleteTagResult,
  optimistic: ({ tag }) => [
    ListNotes.patchAll(withoutTagOnNotes(tag)),
    ListTags.patchAll(withoutTag(tag)),
  ],
  invalidates: () => [NotesTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      return ({ tag }) =>
        notes.deleteTag(tag).pipe(
          Effect.match({
            onSuccess: ({ ids }) => DeleteTagResult.SucceededDeleteTag({ ids }),
            onFailure: (error) =>
              Match.valueTags(error, {
                TagNotFound: () =>
                  DeleteTagResult.SucceededDeleteTag({ ids: [] }),
                ApiUnavailable: () => DeleteTagResult.FailedDeleteTag(),
              }),
          }),
          onDefect(DeleteTagResult.FailedDeleteTag())
        );
    })
  );
}

export const deleteTag = (tag: string) =>
  DeleteTag.make({ tag }).pipe(Command.afterRefetch(refetchBudget));
