import { describe, expect, it } from "vitest";

import { withTagColor } from "../tag-color.ts";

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
