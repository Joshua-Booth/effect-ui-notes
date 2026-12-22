import { Schema } from "effect";

const PinRequest = Schema.Struct({
  id: Schema.String,
  sent: Schema.Boolean,
  wanted: Schema.Boolean,
});
type PinRequest = typeof PinRequest.Type;

// The pins still on their way to the server, at most one for each note.
export const PendingPins = Schema.Array(PinRequest);
export type PendingPins = typeof PendingPins.Type;

export const PinOutcome = Schema.Literals(["saved", "failed", "gone"]);
export type PinOutcome = typeof PinOutcome.Type;

export interface PinStep {
  readonly pins: PendingPins;
  readonly send: boolean | null;
  readonly failed: boolean;
}

const requestFor = (pins: PendingPins, id: string) =>
  pins.find((pin) => pin.id === id);

const without = (pins: PendingPins, id: string) =>
  pins.filter((pin) => pin.id !== id);

const quiet = (pins: PendingPins): PinStep => ({
  pins,
  send: null,
  failed: false,
});

const sending = (pins: PendingPins, id: string, pinned: boolean): PinStep => ({
  pins: [...without(pins, id), { id, sent: pinned, wanted: pinned }],
  send: pinned,
  failed: false,
});

export const isPinPending = (pins: PendingPins, id: string) =>
  requestFor(pins, id) !== undefined;

export const shownPinned = (
  pins: PendingPins,
  note: { readonly id: string; readonly pinned: boolean }
) => requestFor(pins, note.id)?.wanted ?? note.pinned;

// One request at a time for each note. A click made meanwhile only changes
// what's wanted, which goes out once the answer is in.
export const requestPin = (
  pins: PendingPins,
  id: string,
  pinned: boolean
): PinStep => {
  const running = requestFor(pins, id);
  return running === undefined
    ? sending(pins, id, pinned)
    : quiet([...without(pins, id), { ...running, wanted: pinned }]);
};

// A failed request may still have landed, so it says nothing about what the
// server holds, and a click made after it goes out either way.
export const settlePin = (
  pins: PendingPins,
  id: string,
  outcome: PinOutcome
): PinStep => {
  const settled = requestFor(pins, id);
  if (settled === undefined) return quiet(pins);
  if (outcome === "gone") return quiet(without(pins, id));
  if (settled.wanted !== settled.sent) return sending(pins, id, settled.wanted);
  return { ...quiet(without(pins, id)), failed: outcome === "failed" };
};
