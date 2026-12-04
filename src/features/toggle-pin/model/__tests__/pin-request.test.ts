import { Schema } from "effect";
import { describe, expect, it } from "vitest";

import {
  click,
  idle,
  PinRequest,
  settle,
  shownPinned,
} from "../pin-request.ts";

const pinning = { saving: { sent: true, wanted: true }, failed: false };
const clickedBack = { saving: { sent: true, wanted: false }, failed: false };

describe("PinRequest", () => {
  it("survives encoding and decoding with a request on its way", () => {
    const encoded = Schema.encodeSync(PinRequest)(clickedBack);
    const decode = Schema.decodeUnknownSync(PinRequest);
    expect(decode(encoded)).toEqual(clickedBack);
    expect(() => decode({ ...encoded, saving: { sent: true } })).toThrow();
  });
});

describe("shownPinned", () => {
  it("shows the last click, or the saved value when nothing is on its way", () => {
    expect(shownPinned(idle, true)).toBe(true);
    expect(shownPinned(idle, false)).toBe(false);
    expect(shownPinned(clickedBack, true)).toBe(false);
  });
});

describe("click", () => {
  it("sends the opposite of the saved value when nothing is on its way", () => {
    expect(click(idle, false)).toEqual({ request: pinning, send: true });
    expect(click({ saving: null, failed: true }, true)).toEqual({
      request: { saving: { sent: false, wanted: false }, failed: false },
      send: false,
    });
  });

  it("only flips what's wanted while a request is on its way", () => {
    expect(click(pinning, false)).toEqual({ request: clickedBack, send: null });
    expect(click(clickedBack, false)).toEqual({ request: pinning, send: null });
  });
});

describe("settle", () => {
  it("goes idle once the saved value is the one wanted", () => {
    expect(settle(pinning, "saved")).toEqual({ request: idle, send: null });
  });

  it("sends the last click when it differs from what was just saved", () => {
    expect(settle(clickedBack, "saved")).toEqual({
      request: { saving: { sent: false, wanted: false }, failed: false },
      send: false,
    });
  });

  it("reports a failure only when the last click was the one that failed", () => {
    expect(settle(pinning, "failed")).toEqual({
      request: { saving: null, failed: true },
      send: null,
    });
    expect(settle(clickedBack, "failed")).toEqual({
      request: idle,
      send: null,
    });
  });

  it("stops without a word when the note is gone", () => {
    expect(settle(pinning, "gone")).toEqual({ request: idle, send: null });
    expect(settle(clickedBack, "gone")).toEqual({ request: idle, send: null });
  });

  it("ignores a result when nothing is on its way", () => {
    expect(settle(idle, "saved")).toEqual({ request: idle, send: null });
    expect(settle(idle, "failed")).toEqual({ request: idle, send: null });
  });
});
