import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import { askingToLeave, discarded, Leave, savingToLeave } from "../leave.ts";

const attempt = { _tag: "Navigate", href: "/", replace: false } as const;
const savingFirst = Leave.SavingFirst({ attempt });
const asking = Leave.Asking({ attempt });
const gone = Leave.Discarded();

describe("savingToLeave", () => {
  it("gives the held navigation only while saving first", () => {
    expect(savingToLeave(savingFirst)).toBe(attempt);
    for (const leave of [asking, gone, null]) {
      expect(savingToLeave(leave)).toBeNull();
    }
  });
});

describe("askingToLeave", () => {
  it("gives the held navigation only while asking", () => {
    expect(askingToLeave(asking)).toBe(attempt);
    for (const leave of [savingFirst, gone, null]) {
      expect(askingToLeave(leave)).toBeNull();
    }
  });
});

describe("discarded", () => {
  it("is true only after leaving without saving", () => {
    expect(discarded(gone)).toBe(true);
    for (const leave of [savingFirst, asking, null]) {
      expect(discarded(leave)).toBe(false);
    }
  });
});

describe("Leave", () => {
  it("keeps the held navigation through encoding and decoding", () => {
    const roundTrip = Schema.decodeUnknownSync(Leave);
    for (const leave of [savingFirst, asking, gone]) {
      expect(roundTrip(Schema.encodeSync(Leave)(leave))).toEqual(leave);
    }
  });
});
