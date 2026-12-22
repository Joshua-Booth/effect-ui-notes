import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { makeSummary } from "#shared/testing";

import { PendingDeletes, withoutPending } from "../pending-deletes.ts";

const groceries = makeSummary({
  id: "groceries",
  title: "Groceries",
  tags: ["home", "shopping"],
});
const trip = makeSummary({ id: "trip", title: "Trip", tags: ["travel"] });
const reading = makeSummary({ id: "reading", title: "Reading list" });

describe("withoutPending", () => {
  it("leaves the notes as they are with nothing being deleted", () => {
    const notes = [groceries, trip];
    const shown = withoutPending(notes, { notes: [], tags: [] });
    expect(shown).toEqual(notes);
    expect(shown[0]).toBe(groceries);
  });

  it("leaves out the notes being deleted", () => {
    expect(
      withoutPending([groceries, trip, reading], {
        notes: ["trip", "reading"],
        tags: [],
      })
    ).toEqual([groceries]);
  });

  it("takes a tag being deleted off the notes that have it, and only those", () => {
    const shown = withoutPending([groceries, trip], {
      notes: [],
      tags: ["shopping", "music"],
    });
    expect(shown).toEqual([{ ...groceries, tags: ["home"] }, trip]);
    expect(shown[1]).toBe(trip);
  });
});

describe("PendingDeletes", () => {
  it("needs both the notes and the tags being deleted", () => {
    const decode = Schema.decodeUnknownSync(PendingDeletes);
    expect(decode({ notes: ["trip"], tags: [] })).toEqual({
      notes: ["trip"],
      tags: [],
    });
    expect(() => decode({ notes: ["trip"] })).toThrow();
    expect(() => decode({ tags: ["shopping"] })).toThrow();
  });
});
