import { describe, expect, it } from "vitest";

import { titleProblemText } from "../title-problem-text.ts";

describe("titleProblemText", () => {
  it("says what to do for each problem", () => {
    expect(titleProblemText("empty")).toBe("Give the note a title.");
    expect(titleProblemText("tooLong")).toBe(
      "Keep the title to 120 characters or fewer."
    );
  });
  it("says nothing when there's no problem", () => {
    expect(titleProblemText(null)).toBeNull();
  });
});
