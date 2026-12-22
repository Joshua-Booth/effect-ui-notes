import { describe, expect, it } from "vitest";

import { makeNote } from "#shared/testing";

import { withoutNote } from "../deleted-note.ts";

describe("withoutNote", () => {
  it("drops only the deleted note", () => {
    const groceries = makeNote({ id: "groceries", title: "Groceries" });
    const trip = makeNote({ id: "trip", title: "Trip" });
    expect(withoutNote("groceries")([groceries, trip])).toEqual([trip]);
    expect(withoutNote("missing")([groceries, trip])).toEqual([
      groceries,
      trip,
    ]);
  });
});
