import type { Note } from "#shared/api";

export type Group = "pinned" | "others";

export interface ListItem {
  readonly note: Note;
  readonly heading: Group | null;
  readonly groupStart: boolean;
  readonly groupEnd: boolean;
}

const group = (
  heading: Group | null,
  notes: ReadonlyArray<Note>
): ReadonlyArray<ListItem> =>
  notes.map((note, i) => ({
    note,
    heading: i === 0 ? heading : null,
    groupStart: i === 0,
    groupEnd: i === notes.length - 1,
  }));

export const listItems = (
  notes: ReadonlyArray<Note>
): ReadonlyArray<ListItem> => {
  const pinned = notes.filter((note) => note.pinned);
  const others = notes.filter((note) => !note.pinned);
  return pinned.length === 0
    ? group(null, others)
    : [...group("pinned", pinned), ...group("others", others)];
};
