import { DateTime } from "effect";
import { describe, expect, it } from "vitest";

import { elapsed } from "../elapsed.ts";

const now = DateTime.makeUnsafe("2026-12-03T12:00:00Z");
const before = (iso: string) => elapsed(DateTime.makeUnsafe(iso), now);

describe("elapsed", () => {
  it.each([
    ["2026-12-03T12:00:30Z", { unit: "now" }],
    ["2026-12-03T12:05:00Z", { unit: "now" }],
    ["2026-12-03T11:59:00Z", { unit: "minute", amount: 1 }],
    ["2026-12-03T11:01:00Z", { unit: "minute", amount: 59 }],
    ["2026-12-03T11:00:00Z", { unit: "hour", amount: 1 }],
    ["2026-12-02T12:01:00Z", { unit: "hour", amount: 23 }],
    ["2026-12-02T12:00:00Z", { unit: "day", amount: 1 }],
    ["2026-11-26T12:01:00Z", { unit: "day", amount: 6 }],
    ["2026-11-26T12:00:00Z", { unit: "date", thisYear: true }],
    ["2025-12-20T12:00:00Z", { unit: "date", thisYear: false }],
  ])("counts %s as %o", (when, expected) => {
    expect(before(when)).toEqual(expected);
  });
});
