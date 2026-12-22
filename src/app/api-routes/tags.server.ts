import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";

import { NotesApi } from "#shared/api";
import { NotesRepo } from "#shared/db";

export const TagsHandlers = HttpApiBuilder.group(
  NotesApi,
  "tags",
  Effect.fn(function* (handlers) {
    const repo = yield* NotesRepo;
    return handlers.handleAll({
      list: () => repo.listTags,
      notes: ({ params }) => repo.taggedNotes(params.name),
      delete: ({ params }) => repo.deleteTag(params.name),
      restore: ({ params, payload }) =>
        repo.restoreTag(params.name, payload.ids),
      setColor: ({ params, payload }) =>
        repo.setTagColor(params.name, payload.color),
    });
  })
);
