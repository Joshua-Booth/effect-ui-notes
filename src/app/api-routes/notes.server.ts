import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";

import { NotesApi } from "#shared/api";
import { NotesRepo } from "#shared/db";

export const NotesHandlers = HttpApiBuilder.group(
  NotesApi,
  "notes",
  Effect.fn(function* (handlers) {
    const repo = yield* NotesRepo;
    return handlers.handleAll({
      list: ({ query }) => repo.list({ tag: query.tag }),
      get: ({ params }) => repo.get(params.id),
      create: ({ payload }) =>
        repo.create(payload.title, payload.tags, payload.id),
      save: ({ params, payload }) => repo.save(params.id, payload),
      setPinned: ({ params, payload }) =>
        repo.setPinned(params.id, payload.pinned),
      delete: ({ params }) => repo.delete(params.id),
      restore: ({ params }) => repo.restore(params.id),
    });
  })
);
