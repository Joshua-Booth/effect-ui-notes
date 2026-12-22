import { describe, expect, it } from "vitest";

import { makeSummary } from "#shared/testing";

import { withoutTag, withoutTagOnNotes } from "../deleted-tag.ts";

describe("withoutTagOnNotes", () => {
  const groceries = makeSummary({
    id: "groceries",
    title: "Groceries",
    tags: ["home", "shopping"],
  });
  const trip = makeSummary({ id: "trip", title: "Trip", tags: ["travel"] });

  it("takes the tag off every note in another list", () => {
    const page = { notes: [groceries, trip], next: null };
    const [first, second] = withoutTagOnNotes("shopping")(page, {}).notes;
    expect(first?.tags).toEqual(["home"]);
    expect(second).toBe(trip);
  });
  it("leaves the deleted tag's own list as it was", () => {
    const list = { notes: [groceries], next: null };
    expect(withoutTagOnNotes("shopping")(list, { tag: "shopping" })).toBe(list);
    expect(
      withoutTagOnNotes("shopping")(list, { tag: "home" }).notes[0]?.tags
    ).toEqual(["home"]);
  });
});

describe("withoutTag", () => {
  it("drops the deleted tag from the summary", () => {
    expect(
      withoutTag("shopping")([
        { name: "home", count: 1, color: null },
        { name: "shopping", count: 2, color: "#2563eb" },
      ])
    ).toEqual([{ name: "home", count: 1, color: null }]);
  });
});
