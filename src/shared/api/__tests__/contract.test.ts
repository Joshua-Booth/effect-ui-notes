import { describe, expect, it } from "vitest";

import { makeNote } from "#shared/testing";

import { summarize } from "../contract.ts";

const excerptOf = (body: string) =>
  summarize(makeNote({ id: "a", title: "A", body })).excerpt;

describe("summarize", () => {
  it("swaps the text for its first 200 characters", () => {
    const { body, ...rest } = makeNote({
      id: "a",
      title: "A",
      body: "x".repeat(201),
    });
    expect(summarize({ body, ...rest })).toEqual({
      ...rest,
      excerpt: "x".repeat(200),
    });
  });

  it("keeps a short text whole, line breaks included", () => {
    expect(excerptOf("Milk\neggs")).toBe("Milk\neggs");
  });

  it("skips the blank space a text starts with", () => {
    expect(excerptOf("\n".repeat(300) + "Milk")).toBe("Milk");
    expect(excerptOf(" \n ")).toBe("");
  });

  it("never cuts an emoji in half", () => {
    expect(excerptOf("x".repeat(199) + "🧀🍞")).toBe("x".repeat(199) + "🧀");
  });
});
