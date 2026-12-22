import { describe, expect, it } from "vitest";

import {
  changeList,
  type Creation,
  type Creations,
  creationIn,
  failCreation,
  forgetCreation,
  forgetFailed,
  noCreations,
  openCreation,
  startCreation,
} from "../creations.ts";

const creating: Creation = {
  tag: "travel",
  title: "Ferry times",
  stage: "creating",
};
const opening: Creation = { ...creating, stage: "opening" };
const failed: Creation = { ...creating, stage: "failed" };
const elsewhere: Creation = { ...creating, tag: null };
const ferry = { tag: "travel", title: "Ferry times", id: "n1" };

const showing = (...shown: ReadonlyArray<Creation>): Creations => ({
  shown,
  failed: [],
});
const afterFailing: Creations = { shown: [failed], failed: [ferry] };

describe("startCreation", () => {
  it("starts one for each list", () => {
    expect(startCreation(showing(elsewhere), "travel", "Ferry times")).toEqual({
      id: null,
      creations: showing(elsewhere, creating),
    });
  });

  it("starts nothing while the list's last note is on its way", () => {
    expect(
      startCreation(showing(creating), "travel", "Packing list")
    ).toBeNull();
    expect(startCreation(showing(opening), "travel", "Ferry times")).toBeNull();
  });

  it("asks for the same note again after a failure, also after leaving the list", () => {
    const left = changeList(afterFailing, "travel", null);
    for (const creations of [afterFailing, left]) {
      expect(startCreation(creations, "travel", "Ferry times")).toEqual({
        id: "n1",
        creations: showing(creating),
      });
    }
  });

  it("asks for a new note when the title or the list is another one", () => {
    expect(
      startCreation(afterFailing, "travel", "Packing list")?.id
    ).toBeNull();
    expect(startCreation(afterFailing, null, "Ferry times")?.id).toBeNull();
  });

  it("asks for a new note after a retry worked", () => {
    const retried = startCreation(afterFailing, "travel", "Ferry times")!;
    const made = forgetCreation(retried.creations, "travel");
    expect(startCreation(made, "travel", "Ferry times")?.id).toBeNull();
  });

  it("asks for a new note once the failed one is forgotten", () => {
    const creations = forgetFailed(afterFailing, "n1");
    expect(startCreation(creations, "travel", "Ferry times")?.id).toBeNull();
  });
});

describe("a create that ends", () => {
  it("changes only its own list", () => {
    const both = showing(elsewhere, creating);
    expect(openCreation(both, "travel", "Ferry times")).toEqual(
      showing(elsewhere, opening)
    );
    expect(failCreation(both, ferry)).toEqual({
      shown: [elsewhere, failed],
      failed: [ferry],
    });
    expect(creationIn(both, "travel")).toBe(creating);
    expect(creationIn(both, "work")).toBeNull();
  });
});

describe("changeList", () => {
  it("stops showing what the list that was left has shown", () => {
    expect(changeList(afterFailing, "travel", null).shown).toEqual([]);
    expect(changeList(showing(opening), "travel", undefined)).toEqual(
      noCreations
    );
  });

  it("keeps a create on its way, and what other lists still have to show", () => {
    const running = showing(creating);
    expect(changeList(running, "travel", null)).toEqual(running);
    expect(changeList(afterFailing, null, "travel")).toEqual(afterFailing);
    expect(changeList(afterFailing, undefined, "travel")).toEqual(afterFailing);
  });

  it("keeps everything when the same list is opened again", () => {
    expect(changeList(afterFailing, "travel", "travel")).toEqual(afterFailing);
  });
});
