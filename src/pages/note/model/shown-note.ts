import { Option } from "effect";
import { AsyncResult } from "effect/reactivity";

import type {
  ApiUnavailable,
  Note,
  NoteNotFound,
  NoteSummary,
} from "#shared/api";

type LoadResult = AsyncResult.AsyncResult<Note, NoteNotFound | ApiUnavailable>;

export type ShownNote =
  | { readonly _tag: "Editor"; readonly note: Note }
  | { readonly _tag: "Preview"; readonly note: NoteSummary }
  | {
      readonly _tag: "Failed";
      readonly error: Option.Option<NoteNotFound | ApiUnavailable>;
      readonly waiting: boolean;
    }
  | { readonly _tag: "Loading" };

interface ShownNoteInput {
  readonly result: LoadResult;
  readonly id: string;
  readonly listCopy: Option.Option<NoteSummary>;
}

// The list may know of a newer version than this page's cache, such as after a
// save the page left before its refetch landed. It holds only the start of the
// text, so the editor waits for the whole note instead of opening on either.
export const shownNote = ({
  result,
  id,
  listCopy,
}: ShownNoteInput): ShownNote => {
  const fromList = Option.filter(listCopy, (note) => note.id === id);
  const newestVersion = Option.match(fromList, {
    onNone: () => 0,
    onSome: (note) => note.version,
  });
  const loaded = Option.filter(
    AsyncResult.value(result),
    (note) => note.id === id && note.version >= newestVersion
  );
  if (Option.isSome(loaded)) {
    return { _tag: "Editor", note: loaded.value };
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
