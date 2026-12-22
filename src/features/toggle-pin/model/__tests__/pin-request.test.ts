import { describe, expect, it } from "vitest";

import {
  isPinPending,
  type PendingPins,
  requestPin,
  settlePin,
  shownPinned,
} from "../pin-request.ts";

const other = { id: "other", sent: true, wanted: true };
const pinning: PendingPins = [other, { id: "n1", sent: true, wanted: true }];
const clickedBack: PendingPins = [
  other,
  { id: "n1", sent: true, wanted: false },
];
const unpinning: PendingPins = [
  other,
  { id: "n1", sent: false, wanted: false },
];

describe("shownPinned", () => {
  it("shows the last click, or the saved value when nothing is on its way", () => {
    expect(shownPinned([other], { id: "n1", pinned: true })).toBe(true);
    expect(shownPinned([other], { id: "n1", pinned: false })).toBe(false);
    expect(shownPinned(clickedBack, { id: "n1", pinned: true })).toBe(false);
  });
});

describe("isPinPending", () => {
  it("is true only for a note with a pin on its way", () => {
    expect(isPinPending(pinning, "n1")).toBe(true);
    expect(isPinPending([other], "n1")).toBe(false);
  });
});

describe("requestPin", () => {
  it("sends the pin when nothing is on its way for the note", () => {
    expect(requestPin([other], "n1", true)).toEqual({
      pins: pinning,
      send: true,
      failed: false,
    });
  });

  it("only changes what's wanted while a request is on its way", () => {
    expect(requestPin(pinning, "n1", false)).toEqual({
      pins: clickedBack,
      send: null,
      failed: false,
    });
    expect(requestPin(clickedBack, "n1", true).pins).toEqual(pinning);
  });
});

describe("settlePin", () => {
  it("is done once the value it sent is the one wanted", () => {
    expect(settlePin(pinning, "n1", "saved")).toEqual({
      pins: [other],
      send: null,
      failed: false,
    });
  });

  it("sends the last click when it isn't what was just sent, landed or not", () => {
    for (const outcome of ["saved", "failed"] as const) {
      expect(settlePin(clickedBack, "n1", outcome)).toEqual({
        pins: unpinning,
        send: false,
        failed: false,
      });
    }
  });

  it("reports a failure when the last click is the one that failed", () => {
    expect(settlePin(pinning, "n1", "failed")).toEqual({
      pins: [other],
      send: null,
      failed: true,
    });
  });

  it("stops without a word when the note is gone", () => {
    for (const pins of [pinning, clickedBack]) {
      expect(settlePin(pins, "n1", "gone")).toEqual({
        pins: [other],
        send: null,
        failed: false,
      });
    }
  });

  it("ignores an answer when nothing is on its way", () => {
    expect(settlePin([other], "n1", "failed")).toEqual({
      pins: [other],
      send: null,
      failed: false,
    });
  });
});
