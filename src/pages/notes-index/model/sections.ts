import { DateTime } from "effect";

import type { NoteSummary } from "#shared/api";

export type Group = "pinned" | "others";

export interface ListItem {
  readonly note: NoteSummary;
  readonly heading: Group | null;
  readonly groupStart: boolean;
  readonly groupEnd: boolean;
}

// Changes when a note moves in the list. The list stays with the row at the top
// of the screen, and must not follow a note that was pinned from there.
export const placeKey = ({ id, pinned, updatedAt }: NoteSummary) =>
  `${id} ${pinned} ${DateTime.toEpochMillis(updatedAt)}`;

const group = (
  heading: Group | null,
  notes: ReadonlyArray<NoteSummary>
): ReadonlyArray<ListItem> =>
  notes.map((note, i) => ({
    note,
    heading: i === 0 ? heading : null,
    groupStart: i === 0,
    groupEnd: i === notes.length - 1,
  }));

export const listItems = (
  notes: ReadonlyArray<NoteSummary>
): ReadonlyArray<ListItem> => {
  const pinned = notes.filter((note) => note.pinned);
  const others = notes.filter((note) => !note.pinned);
  return pinned.length === 0
    ? group(null, others)
    : [...group("pinned", pinned), ...group("others", others)];
};
