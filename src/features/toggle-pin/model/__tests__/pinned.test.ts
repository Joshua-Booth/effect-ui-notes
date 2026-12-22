import { DateTime } from "effect";
import { describe, expect, it } from "vitest";

import { makeSummary } from "#shared/testing";

import { withPendingPins } from "../pinned.ts";

const at = (iso: string) => DateTime.makeUnsafe(iso);

const notes = [
  makeSummary({
    id: "b",
    title: "B",
    pinned: true,
    updatedAt: at("2026-12-01T09:00:00Z"),
  }),
  makeSummary({ id: "c", title: "C", updatedAt: at("2026-12-03T09:00:00Z") }),
  makeSummary({ id: "a", title: "A", updatedAt: at("2026-12-02T09:00:00Z") }),
  makeSummary({ id: "d", title: "D", updatedAt: at("2026-12-02T09:00:00Z") }),
];

const withPinned = (id: string, wanted: boolean) => (list: typeof notes) =>
  withPendingPins(list, [{ id, sent: !wanted, wanted }]);

const order = (list: ReadonlyArray<{ id: string; pinned: boolean }>) =>
  list.map(({ id, pinned }) => `${id}${pinned ? "*" : ""}`);

describe("withPendingPins", () => {
  it("gives back the list it was given when no pin is on its way", () => {
    expect(withPendingPins(notes, [])).toBe(notes);
  });

  it("shows every pin still on its way", () => {
    const pins = [
      { id: "a", sent: true, wanted: true },
      { id: "b", sent: false, wanted: false },
    ];
    expect(order(withPendingPins(notes, pins))).toEqual(["a*", "c", "d", "b"]);
  });

  it("moves a newly pinned note among the pinned ones, newest first", () => {
    expect(order(withPinned("c", true)(notes))).toEqual(["c*", "b*", "a", "d"]);
  });

  it("puts an unpinned note back among the others by when it was edited", () => {
    expect(order(withPinned("b", false)(notes))).toEqual(["c", "a", "d", "b"]);
  });

  it("breaks a tie in edit time by id, as the server does", () => {
    const tied = [notes[3]!, notes[2]!];
    expect(order(withPinned("x", true)(tied))).toEqual(["a", "d"]);
  });

  it("leaves the list alone when the note isn't in it", () => {
    expect(withPinned("missing", true)(notes)).toEqual([
      notes[0],
      notes[1],
      notes[2],
      notes[3],
    ]);
  });

  it("doesn't change the list it was given", () => {
    const before = order(notes);
    withPinned("c", true)(notes);
    expect(order(notes)).toEqual(before);
  });
});
