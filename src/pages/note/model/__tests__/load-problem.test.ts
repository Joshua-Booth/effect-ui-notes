import { Option } from "effect";
import { describe, expect, it } from "vitest";

import { ApiUnavailable, NoteNotFound } from "#shared/api";

import { loadProblem, whileOffline } from "../load-problem.ts";

describe("loadProblem", () => {
  it("names each way loading a note can fail", () => {
    expect(loadProblem(Option.some(new NoteNotFound({ id: "n1" })))).toBe(
      "notFound"
    );
    expect(
      loadProblem(Option.some(new ApiUnavailable({ reason: "offline" })))
    ).toBe("unavailable");
    expect(loadProblem(Option.none())).toBe("failed");
  });
});

describe("whileOffline", () => {
  it("shows an unreachable server as offline while the browser is offline", () => {
    expect(whileOffline("unavailable", false)).toBe("offline");
    expect(whileOffline("unavailable", true)).toBe("unavailable");
  });

  it("keeps the other problems as they are, online or not", () => {
    expect(whileOffline("notFound", false)).toBe("notFound");
    expect(whileOffline("failed", false)).toBe("failed");
  });
});
