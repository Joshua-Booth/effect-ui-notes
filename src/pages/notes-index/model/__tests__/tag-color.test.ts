import { describe, expect, it } from "vitest";

import { hasTagColor, withTagColor } from "../tag-color.ts";

describe("withTagColor", () => {
  const tags = [
    { name: "home", count: 1, color: null },
    { name: "side project", count: 2, color: "#2563eb" },
  ];

  it("colours the tag it names, matched after normalising", () => {
    expect(withTagColor("  Side   PROJECT ", "#16a34a")(tags)).toEqual([
      { name: "home", count: 1, color: null },
      { name: "side project", count: 2, color: "#16a34a" },
    ]);
  });

  it("clears a colour and leaves a list without the tag alone", () => {
    expect(withTagColor("side project", null)(tags)).toEqual([
      { name: "home", count: 1, color: null },
      { name: "side project", count: 2, color: null },
    ]);
    expect(withTagColor("work", "#16a34a")(tags)).toEqual(tags);
  });
});

describe("hasTagColor", () => {
  const tags = [
    { name: "home", count: 1, color: null },
    { name: "side project", count: 2, color: "#2563eb" },
  ];

  it("matches the tag and colour as the server keeps them", () => {
    expect(hasTagColor(tags, " Side PROJECT", "#2563EB")).toBe(true);
    expect(hasTagColor(tags, "home", null)).toBe(true);
  });

  it("is false for another colour or a tag the server doesn't list", () => {
    expect(hasTagColor(tags, "side project", null)).toBe(false);
    expect(hasTagColor(tags, "home", "#2563eb")).toBe(false);
    expect(hasTagColor(tags, "work", null)).toBe(false);
  });
});
