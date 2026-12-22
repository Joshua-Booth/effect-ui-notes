import { describe, expect, it } from "vitest";

import {
  changeList,
  type Creation,
  creationIn,
  failCreation,
  openCreation,
  startCreation,
} from "../creations.ts";

const creating: Creation = {
  tag: "travel",
  title: "Ferry times",
  id: null,
  stage: "creating",
};
const opening: Creation = { ...creating, stage: "opening" };
const failed: Creation = { ...creating, id: "n1", stage: "failed" };
const elsewhere: Creation = { ...creating, tag: null };

describe("startCreation", () => {
  it("starts one for each list", () => {
    expect(startCreation([elsewhere], "travel", "Ferry times")).toEqual({
      id: null,
      creations: [elsewhere, creating],
    });
  });

  it("starts nothing while the list's last note is on its way", () => {
    expect(startCreation([creating], "travel", "Packing list")).toBeNull();
    expect(startCreation([opening], "travel", "Ferry times")).toBeNull();
  });

  it("asks for the same note again after a failure", () => {
    expect(startCreation([failed], "travel", "Ferry times")).toEqual({
      id: "n1",
      creations: [{ ...creating, id: "n1" }],
    });
  });

  it("asks for a new note when the title changed since the failure", () => {
    expect(startCreation([failed], "travel", "Packing list")?.id).toBeNull();
  });
});

describe("a create that ends", () => {
  it("changes only its own list", () => {
    const both = [elsewhere, creating];
    expect(openCreation(both, "travel")).toEqual([elsewhere, opening]);
    expect(failCreation(both, "travel", "n1")).toEqual([elsewhere, failed]);
    expect(creationIn(both, "travel")).toBe(creating);
    expect(creationIn(both, "work")).toBeNull();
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
