import { describe, expect, it } from "vitest";

import { freshness } from "../freshness.ts";

describe("freshness", () => {
  it.each([
    [{ unit: "now" } as const, "fresh"],
    [{ unit: "minute", amount: 59 } as const, "fresh"],
    [{ unit: "hour", amount: 1 } as const, "recent"],
    [{ unit: "day", amount: 6 } as const, "recent"],
    [{ unit: "date", thisYear: true } as const, "old"],
    [{ unit: "date", thisYear: false } as const, "old"],
    [null, "old"],
  ])("calls %o %s", (since, expected) => {
    expect(freshness(since)).toBe(expected);
  });
});
