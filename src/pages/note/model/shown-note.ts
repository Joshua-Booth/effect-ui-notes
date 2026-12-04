import { Option } from "effect";
import { AsyncResult } from "effect/reactivity";

import type { ApiUnavailable, Note, NoteNotFound } from "#shared/api";

type LoadResult = AsyncResult.AsyncResult<Note, NoteNotFound | ApiUnavailable>;

export type ShownNote =
  | { readonly _tag: "Editor"; readonly note: Note }
  | { readonly _tag: "Preview"; readonly note: Note }
  | {
      readonly _tag: "Failed";
      readonly error: Option.Option<NoteNotFound | ApiUnavailable>;
      readonly waiting: boolean;
    }
  | { readonly _tag: "Loading" };

interface ShownNoteInput {
  readonly result: LoadResult;
  readonly id: string;
  readonly listCopy: Option.Option<Note>;
}

const newer = (cached: Note, listCopy: Option.Option<Note>) =>
  Option.match(listCopy, {
    onNone: () => cached,
    onSome: (copy) => (copy.version > cached.version ? copy : cached),
  });

// The list may hold a newer copy than this page's cache, such as after a
// save the page left before its refetch landed, so the editor starts from
// whichever is newer.
export const shownNote = ({
  result,
  id,
  listCopy,
}: ShownNoteInput): ShownNote => {
  const forThisNote = (note: Note) => note.id === id;
  const fromList = Option.filter(listCopy, forThisNote);
  const cached = Option.filter(AsyncResult.value(result), forThisNote);
  if (Option.isSome(cached)) {
    return { _tag: "Editor", note: newer(cached.value, fromList) };
  }
  if (AsyncResult.isFailure(result)) {
    return {
      _tag: "Failed",
      error: AsyncResult.error(result),
      waiting: AsyncResult.isWaiting(result),
    };
  }
  return Option.match(fromList, {
    onNone: (): ShownNote => ({ _tag: "Loading" }),
    onSome: (note): ShownNote => ({ _tag: "Preview", note }),
  });
};
