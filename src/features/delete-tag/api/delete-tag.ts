import { Effect, Match, Option, Schema } from "effect";
import { Command } from "effect/ui";

import { confirmLost, ListNotes, ListTags, Notes, NotesTag } from "#shared/api";
import { onDefect } from "#shared/lib";

import { withoutTag, withoutTagOnNotes } from "../model/deleted-tag.ts";
import { DeleteTagResult } from "../model/messages.ts";

const refetchBudget = "5 seconds";

export class DeleteTag extends Command.Service<DeleteTag>()("notes/DeleteTag", {
  // The notes the page knows have the tag. The server names the ones it took
  // the tag off, but these keep Undo working when that answer is lost.
  args: { tag: Schema.String, ids: Schema.Array(Schema.String) },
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
      return ({ tag, ids }) =>
        notes.deleteTag(tag).pipe(
          confirmLost(
            Effect.map(notes.listTags(), (tags) =>
              tags.some((summary) => summary.name === tag)
                ? Option.none()
                : Option.some({ ids })
            )
          ),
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

export const deleteTag = (tag: string, ids: ReadonlyArray<string>) =>
  DeleteTag.make({ tag, ids }).pipe(Command.afterRefetch(refetchBudget));
