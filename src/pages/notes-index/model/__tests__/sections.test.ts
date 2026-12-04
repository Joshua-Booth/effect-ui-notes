import { describe, expect, it } from "vitest";

import { makeNote } from "#shared/testing";

import { listItems } from "../sections.ts";

const note = (id: string, pinned: boolean) =>
  makeNote({ id, title: id, pinned });

const shape = (notes: ReadonlyArray<ReturnType<typeof note>>) =>
  listItems(notes).map(({ note, heading, groupStart, groupEnd }) => [
    note.id,
    heading,
    groupStart,
    groupEnd,
  ]);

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
