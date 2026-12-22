import { describe, expect, it } from "vitest";

import { retriedId } from "../create-attempt.ts";

const failed = { id: "n1", title: "Ferry times", tags: ["travel"] };

describe("retriedId", () => {
  it("keeps the id when the same note is asked for again", () => {
    expect(retriedId(failed, { title: "Ferry times", tags: ["travel"] })).toBe(
      "n1"
    );
  });

  it("asks for a new id when nothing failed, or the note is another one", () => {
    expect(retriedId(null, failed)).toBeNull();
    expect(retriedId(failed, { ...failed, title: "Ferry" })).toBeNull();
    expect(retriedId(failed, { ...failed, tags: [] })).toBeNull();
    expect(retriedId(failed, { ...failed, tags: ["work"] })).toBeNull();
  });
});
