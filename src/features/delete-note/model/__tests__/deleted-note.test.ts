import { describe, expect, it } from "vitest";

import { makeSummary } from "#shared/testing";

import { withoutNote } from "../deleted-note.ts";

describe("withoutNote", () => {
  it("drops only the deleted note", () => {
    const groceries = makeSummary({ id: "groceries", title: "Groceries" });
    const trip = makeSummary({ id: "trip", title: "Trip" });
    const page = { notes: [groceries, trip], next: null };
    expect(withoutNote("groceries")(page)).toEqual({
      notes: [trip],
      next: null,
    });
    expect(withoutNote("missing")(page)).toEqual(page);
  });
});
