import { Case } from "effect/ui/testing";

import { PinButton } from "../pin-button.ts";

const props = { title: "Groceries", pinned: false, pending: false };

export const PinButtonCases = Case.make(PinButton, {
  unpinned: { props },
  pinned: { props: { ...props, pinned: true } },
  pending: { props: { ...props, pinned: true, pending: true } },
});
