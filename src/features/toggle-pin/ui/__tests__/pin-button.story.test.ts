import { describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { Story } from "effect/ui/testing";

import {
  PinButtonEvents as Events,
  PinButtonMessage as Msg,
} from "../../model/messages.ts";
import { PinButton } from "../pin-button.ts";

const props = { title: "Groceries", pinned: false, pending: false };

describe("PinButton", () => {
  it.effect("asks for the opposite of what it shows, busy or not", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(PinButton, props);
      s.send(Msg.Clicked()).emitted(Events.Toggled({ pinned: true }));
      s.props({ ...props, pinned: true, pending: true })
        .send(Msg.Clicked())
        .emitted(Events.Toggled({ pinned: false }));
    })
  );
});
