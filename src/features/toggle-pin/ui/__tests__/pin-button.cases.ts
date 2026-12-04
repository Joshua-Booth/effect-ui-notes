import { Case } from "effect/ui/testing";

import { Notes } from "#shared/api";
import { makeNote } from "#shared/testing";

import { PinButton } from "../pin-button.ts";

const note = makeNote({ id: "groceries", title: "Groceries" });
const props = { id: note.id, title: note.title };

export const PinButtonCases = Case.make(PinButton, {
  unpinned: {
    props: { ...props, pinned: false },
    layer: Notes.layerMemory([note]),
  },
  pinned: {
    props: { ...props, pinned: true },
    layer: Notes.layerMemory([{ ...note, pinned: true }]),
  },
  failed: {
    props: { ...props, pinned: false },
    model: { saving: null, failed: true, tip: false },
    layer: Notes.layerUnavailable(),
  },
  saving: {
    props: { ...props, pinned: false },
    layer: Notes.layerPending,
  },
  unreachable: {
    props: { ...props, pinned: false },
    layer: Notes.layerUnavailable(),
  },
});
