import { describe, expect, it } from "vitest";

import { tagListNote, tagSuggestions } from "../tag-suggestions.ts";

const known = ["cards", "car", "home", "scarf", "shopping"];
const ten = Array.from({ length: 10 }, (_, index) => `tag ${index}`);
const tags = (input: string, chosen: ReadonlyArray<string> = []) =>
  tagSuggestions(known, chosen, input).map(({ tag, isNew }) =>
    isNew ? `+${tag}` : tag
  );

describe("tagSuggestions", () => {
  it("offers every tag the note doesn't have yet, in order, while nothing is typed", () => {
    expect(tags("", ["home"])).toEqual(["car", "cards", "scarf", "shopping"]);
  });

  it("puts the exact match first, then tags that start with the text, then the rest", () => {
    expect(tags("car")).toEqual(["car", "cards", "scarf"]);
  });

  it("puts tags that start with the text before ones that only contain it", () => {
    expect(
      tagSuggestions(["echo", "home", "shopping"], [], "ho").map(
        ({ tag }) => tag
      )
    ).toEqual(["home", "echo", "shopping", "ho"]);
  });

  it("matches the text however it was typed", () => {
    expect(tags("  CAR ")).toEqual(["car", "cards", "scarf"]);
  });

  it("offers to create a tag that doesn't exist, after the matches", () => {
    expect(tags("ca")).toEqual(["car", "cards", "scarf", "+ca"]);
    expect(tags("Bike  Shed")).toEqual(["+bike shed"]);
  });

  it("doesn't offer to create a tag the note already has", () => {
    expect(tags("urgent", ["urgent"])).toEqual([]);
  });

  it("doesn't offer to create a tag that's too long", () => {
    expect(tags("x".repeat(40))).toEqual([]);
  });

  it("offers nothing once the note has as many tags as it can hold", () => {
    expect(tags("", ten)).toEqual([]);
    expect(tags("bike", ten)).toEqual([]);
    expect(tags("", ten.slice(1))).toEqual([
      "car",
      "cards",
      "home",
      "scarf",
      "shopping",
    ]);
  });
});

describe("tagListNote", () => {
  it("hints how to make a tag while nothing is typed", () => {
    expect(tagListNote([], "")).toBe("hint");
    expect(tagListNote([], "   ")).toBe("hint");
  });

  it("says the note is full once it holds as many tags as it can", () => {
    expect(tagListNote(ten, "")).toBe("full");
    expect(tagListNote(ten.slice(1), "")).toBe("hint");
  });

  it("says nothing while a tag is being typed", () => {
    expect(tagListNote([], "bike")).toBeNull();
    expect(tagListNote(ten, "bike")).toBeNull();
  });
});
