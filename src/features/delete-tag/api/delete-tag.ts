import { Effect, Match, Option, Schema } from "effect";
import { Command } from "effect/ui";

import { confirmLost, ListNotes, ListTags, Notes, NotesTag } from "#shared/api";
import { onDefect } from "#shared/lib";

import { withoutTag, withoutTagOnNotes } from "../model/deleted-tag.ts";
import { DeleteTagResult } from "../model/messages.ts";

const refetchBudget = "5 seconds";

// Reads which notes have the tag first, as the delete's answer names them for
// Undo and may be lost.
const remove = (notes: Notes["Service"], tag: string) =>
  Effect.flatMap(notes.taggedNotes(tag), (tagged) =>
    notes
      .deleteTag(tag)
      .pipe(
        confirmLost(
          Effect.map(notes.listTags(), (tags) =>
            tags.some((summary) => summary.name === tag)
              ? Option.none()
              : Option.some(tagged)
          )
        )
      )
  );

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
        remove(notes, tag).pipe(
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
