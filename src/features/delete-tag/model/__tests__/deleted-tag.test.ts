import { describe, expect, it } from "vitest";

import { makeNote } from "#shared/testing";

import {
  deletedTagOf,
  deletedTagToastId,
  withoutTag,
  withoutTagOnNotes,
} from "../deleted-tag.ts";

describe("deletedTagToastId", () => {
  it("carries the tag and the notes it came off, and reads them back", () => {
    const deleted = { tag: "side project", ids: ["a", "b"] };
    const toastId = deletedTagToastId(deleted);
    expect(toastId.startsWith("deleted-tag:")).toBe(true);
    expect(deletedTagOf(toastId)).toEqual(deleted);
  });
  it("keeps quotes and colons in a tag", () => {
    const deleted = { tag: 'say "hi": now', ids: [] };
    expect(deletedTagOf(deletedTagToastId(deleted))).toEqual(deleted);
  });
  it("ignores another toast or a broken one", () => {
    expect(deletedTagOf("deleted-note:groceries")).toBeNull();
    expect(deletedTagOf("deleted-tag:not json")).toBeNull();
    expect(deletedTagOf('deleted-tag:{"tag":"x"}')).toBeNull();
    expect(deletedTagOf('x-deleted-tag:{"tag":"x","ids":[]}')).toBeNull();
  });
});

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
