import { describe, expect, it } from "vitest";

import { tagProblem } from "../tag.ts";

const ten = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];

describe("tagProblem", () => {
  it("accepts a tag once it's trimmed", () => {
    expect(tagProblem("  Work ", [])).toBeNull();
  });
  it("asks for text when there's only whitespace", () => {
    expect(tagProblem("   ", [])).toBe("empty");
  });
  it("accepts 32 characters and rejects 33", () => {
    expect(tagProblem("a".repeat(32), [])).toBeNull();
    expect(tagProblem("a".repeat(33), [])).toBe("tooLong");
  });
  it("rejects an eleventh tag", () => {
    expect(tagProblem("k", ten)).toBe("tooMany");
  });
  it("accepts a tag the note already has, even when it's full", () => {
    expect(tagProblem(" A ", ten)).toBeNull();
  });
});
