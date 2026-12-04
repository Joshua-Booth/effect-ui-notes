import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { Story } from "effect/ui/testing";

import { SetPinned } from "../../api/set-pinned.ts";
import { PinButtonMessage as Msg } from "../../model/messages.ts";
import { PinButtonNoDeps } from "../pin-button.ts";

const props = { id: "n1", title: "Groceries", pinned: false };
const pin = SetPinned.make({ id: "n1", pinned: true });

describe("PinButton", () => {
  it.effect("shows the click at once and sends it", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(PinButtonNoDeps, props);
      s.send(Msg.Clicked()).expectExact(
        SetPinned.make({ id: "n1", pinned: true })
      );
      assert.deepStrictEqual(s.model.saving, { sent: true, wanted: true });
      s.resolve(SetPinned, Msg.SucceededSetPinned());
      assert.isNull(s.model.saving);
      assert.isFalse(s.model.failed);
    })
  );

  it.effect(
    "takes clicks made while a save runs, then sends only the last one",
    () =>
      Effect.gen(function* () {
        const s = yield* Story.make(PinButtonNoDeps, props);
        s.send(Msg.Clicked())
          .expectExact(SetPinned.make({ id: "n1", pinned: true }))
          .keepPending(SetPinned);
        s.send(Msg.Clicked()).expectExact(pin);
        assert.deepStrictEqual(s.model.saving, { sent: true, wanted: false });
        s.send(Msg.Clicked()).send(Msg.Clicked()).expectExact(pin);
        assert.deepStrictEqual(s.model.saving, { sent: true, wanted: false });

        s.resolve(SetPinned, Msg.SucceededSetPinned()).expectExact(
          SetPinned.make({ id: "n1", pinned: false })
        );
        assert.deepStrictEqual(s.model.saving, { sent: false, wanted: false });
        s.resolve(SetPinned, Msg.SucceededSetPinned()).expectNone();
        assert.isNull(s.model.saving);
      })
  );

  it.effect(
    "sends nothing more when the clicks end where the server already is",
    () =>
      Effect.gen(function* () {
        const s = yield* Story.make(PinButtonNoDeps, props);
        s.send(Msg.Clicked())
          .expectExact(SetPinned.make({ id: "n1", pinned: true }))
          .keepPending(SetPinned);
        s.send(Msg.Clicked()).send(Msg.Clicked()).expectExact(pin);
        s.resolve(SetPinned, Msg.SucceededSetPinned()).expectNone();
        assert.isNull(s.model.saving);
      })
  );

  it.effect("says when the pin wasn't saved, until the next click", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(PinButtonNoDeps, { ...props, pinned: true });
      s.send(Msg.Clicked())
        .expectExact(SetPinned.make({ id: "n1", pinned: false }))
        .resolve(SetPinned, Msg.FailedSetPinned());
      assert.isTrue(s.model.failed);
      assert.isNull(s.model.saving);
      s.send(Msg.Clicked()).expectExact(SetPinned);
      assert.isFalse(s.model.failed);
      s.resolve(SetPinned, Msg.SucceededSetPinned());
    })
  );

  it.effect(
    "says nothing when a save fails after the user clicked back to the saved state",
    () =>
      Effect.gen(function* () {
        const s = yield* Story.make(PinButtonNoDeps, props);
        s.send(Msg.Clicked())
          .expectExact(SetPinned.make({ id: "n1", pinned: true }))
          .keepPending(SetPinned);
        s.send(Msg.Clicked()).expectExact(pin);
        s.resolve(SetPinned, Msg.FailedSetPinned()).expectNone();
        assert.isFalse(s.model.failed);
        assert.isNull(s.model.saving);
      })
  );

  it.effect("stops quietly when the note is gone", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(PinButtonNoDeps, props);
      s.send(Msg.Clicked())
        .expectExact(SetPinned.make({ id: "n1", pinned: true }))
        .keepPending(SetPinned);
      s.send(Msg.Clicked()).expectExact(pin);
      s.resolve(SetPinned, Msg.GoneSetPinned()).expectNone();
      assert.deepStrictEqual(s.model, {
        saving: null,
        failed: false,
        tip: false,
      });
    })
  );
});
