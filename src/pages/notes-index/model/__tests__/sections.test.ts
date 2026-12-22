import { DateTime } from "effect";
import { describe, expect, it } from "vitest";

import { makeSummary } from "#shared/testing";

import { listItems, placeKey } from "../sections.ts";

const note = (id: string, pinned: boolean) =>
  makeSummary({ id, title: id, pinned });

const shape = (notes: ReadonlyArray<ReturnType<typeof note>>) =>
  listItems(notes).map(({ note, heading, groupStart, groupEnd }) => [
    note.id,
    heading,
    groupStart,
    groupEnd,
  ]);

describe("placeKey", () => {
  const before = makeSummary({ id: "a", title: "Before" });

  it("changes when the note moves", () => {
    const pinned = { ...before, pinned: true };
    const edited = {
      ...before,
      updatedAt: DateTime.add(before.updatedAt, { milliseconds: 1 }),
    };
    const other = { ...before, id: "b" };
    expect(new Set([before, pinned, edited, other].map(placeKey)).size).toBe(4);
  });

  it("stays the same when the note doesn't move", () => {
    expect(placeKey({ ...before, title: "After", version: 9 })).toBe(
      placeKey(before)
    );
  });
});

describe("listItems", () => {
  it("is one group with no heading when nothing is pinned", () => {
    expect(shape([note("a", false), note("b", false)])).toEqual([
      ["a", null, true, false],
      ["b", null, false, true],
    ]);
  });

  it("puts pinned notes first, keeping the server's order in each group", () => {
    expect(shape([note("a", true), note("b", false), note("c", true)])).toEqual(
      [
        ["a", "pinned", true, false],
        ["c", null, false, true],
        ["b", "others", true, true],
      ]
    );
  });

  it("has no others heading when every note is pinned", () => {
    expect(shape([note("a", true)])).toEqual([["a", "pinned", true, true]]);
  });

  it("is empty for no notes", () => {
    expect(listItems([])).toEqual([]);
  });
});
