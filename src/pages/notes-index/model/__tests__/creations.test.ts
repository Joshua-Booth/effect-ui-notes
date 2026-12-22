import { describe, expect, it } from "vitest";

import {
  changeList,
  type Creation,
  creationIn,
  forgetCreation,
  isBusy,
  setCreation,
} from "../creations.ts";

const creating: Creation = {
  tag: "travel",
  title: "Ferry times",
  stage: "creating",
};
const opening: Creation = { ...creating, stage: "opening" };
const failed: Creation = { ...creating, stage: "failed" };
const elsewhere: Creation = { ...creating, tag: null };

describe("creations", () => {
  it("has one for each list", () => {
    const both = setCreation([elsewhere], creating);
    expect(both).toEqual([elsewhere, creating]);
    expect(setCreation(both, failed)).toEqual([elsewhere, failed]);
    expect(forgetCreation(both, "travel")).toEqual([elsewhere]);
    expect(creationIn(both, "travel")).toBe(creating);
    expect(creationIn(both, "work")).toBeNull();
  });

  it("is busy until the note is open or the create has failed", () => {
    expect(isBusy(creating)).toBe(true);
    expect(isBusy(opening)).toBe(true);
    expect(isBusy(failed)).toBe(false);
    expect(isBusy(null)).toBe(false);
  });
});

describe("changeList", () => {
  it("forgets what the list that was left has shown", () => {
    expect(changeList([failed], "travel", null)).toEqual([]);
    expect(changeList([opening], "travel", undefined)).toEqual([]);
  });

  it("keeps a create on its way, and what other lists still have to show", () => {
    expect(changeList([creating], "travel", null)).toEqual([creating]);
    expect(changeList([failed], null, "travel")).toEqual([failed]);
    expect(changeList([failed], undefined, "travel")).toEqual([failed]);
  });

  it("keeps everything when the same list is opened again", () => {
    expect(changeList([failed], "travel", "travel")).toEqual([failed]);
  });
});
