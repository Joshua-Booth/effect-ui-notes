import { describe, expect, it } from "vitest";

import { titleProblem } from "../title.ts";

describe("titleProblem", () => {
  it("accepts a title with spaces around it, since it's trimmed", () => {
    expect(titleProblem("  Groceries ")).toBeNull();
  });
  it("asks for a title when there's only whitespace", () => {
    expect(titleProblem("   ")).toBe("empty");
  });
  it("accepts exactly 120 characters", () => {
    expect(titleProblem("a".repeat(120))).toBeNull();
  });
  it("rejects a title over 120 characters", () => {
    expect(titleProblem("a".repeat(121))).toBe("tooLong");
  });
});
