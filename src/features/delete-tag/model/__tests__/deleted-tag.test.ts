import { describe, expect, it } from "vitest";

import { makeNote } from "#shared/testing";

import { withoutTag, withoutTagOnNotes } from "../deleted-tag.ts";

describe("withoutTagOnNotes", () => {
  const groceries = makeNote({
    id: "groceries",
    title: "Groceries",
    tags: ["home", "shopping"],
  });
  const trip = makeNote({ id: "trip", title: "Trip", tags: ["travel"] });

  it("takes the tag off every note in another list", () => {
    const [first, second] = withoutTagOnNotes("shopping")(
      [groceries, trip],
      {}
    );
    expect(first?.tags).toEqual(["home"]);
    expect(second).toBe(trip);
  });
  it("leaves the deleted tag's own list as it was", () => {
    const list = [groceries];
    expect(withoutTagOnNotes("shopping")(list, { tag: "shopping" })).toBe(list);
    expect(
      withoutTagOnNotes("shopping")(list, { tag: "home" })[0]?.tags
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
