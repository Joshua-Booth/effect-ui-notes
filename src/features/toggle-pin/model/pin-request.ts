import { Schema } from "effect";

export const PinRequest = Schema.Struct({
  saving: Schema.NullOr(
    Schema.Struct({ sent: Schema.Boolean, wanted: Schema.Boolean })
  ),
  failed: Schema.Boolean,
});
export type PinRequest = typeof PinRequest.Type;

export const idle: PinRequest = { saving: null, failed: false };

type Outcome = "saved" | "failed" | "gone";

export interface Step {
  readonly request: PinRequest;
  readonly send: boolean | null;
}

const sending = (pinned: boolean): Step => ({
  request: { saving: { sent: pinned, wanted: pinned }, failed: false },
  send: pinned,
});

export const shownPinned = ({ saving }: PinRequest, saved: boolean) =>
  saving?.wanted ?? saved;

export const click = ({ saving }: PinRequest, saved: boolean): Step =>
  saving === null
    ? sending(!saved)
    : {
        request: {
          saving: { ...saving, wanted: !saving.wanted },
          failed: false,
        },
        send: null,
      };

// A request is only sent to change the server's value, so when it ends the
// server holds what was sent if it saved, and the opposite if it failed.
export const settle = ({ saving }: PinRequest, outcome: Outcome): Step => {
  if (saving === null || outcome === "gone")
    return { request: idle, send: null };
  const onServer = outcome === "saved" ? saving.sent : !saving.sent;
  if (saving.wanted === onServer) return { request: idle, send: null };
  return outcome === "saved"
    ? sending(saving.wanted)
    : { request: { saving: null, failed: true }, send: null };
};
