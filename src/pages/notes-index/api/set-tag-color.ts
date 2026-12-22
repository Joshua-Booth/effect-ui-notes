import { Effect, Match, Option, Schema } from "effect";
import { Command } from "effect/ui";

import { confirmLost, ListTags, Notes, NotesTag } from "#shared/api";
import { onDefect } from "#shared/lib";

import { SetTagColorResult } from "../model/tag-color-messages.ts";
import { hasTagColor, withTagColor } from "../model/tag-color.ts";

export class SetTagColor extends Command.Service<SetTagColor>()(
  "notes/SetTagColor",
  {
    args: { tag: Schema.String, color: Schema.NullOr(Schema.String) },
    success: SetTagColorResult,
    // One save at a time, in order, so the colour picked last is the one
    // the server keeps.
    mode: "queue",
    optimistic: ({ tag, color }) => [
      ListTags.patchAll(withTagColor(tag, color)),
    ],
    invalidates: () => [NotesTag],
  }
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const notes = yield* Notes;
      return ({ tag, color }) =>
        notes.setTagColor(tag, color).pipe(
          Effect.asVoid,
          confirmLost(
            Effect.map(notes.listTags(), (tags) =>
              hasTagColor(tags, tag, color)
                ? Option.some(undefined)
                : Option.none()
            )
          ),
          Effect.match({
            onSuccess: () => SetTagColorResult.SucceededSetTagColor(),
            onFailure: (error) =>
              Match.valueTags(error, {
                ApiUnavailable: () => SetTagColorResult.FailedSetTagColor(),
              }),
          }),
          onDefect(SetTagColorResult.FailedSetTagColor())
        );
    })
  );
}
