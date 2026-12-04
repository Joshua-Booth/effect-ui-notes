import type { Layer } from "effect";

import { Case } from "effect/ui/testing";

import { Notes } from "#shared/api";
import { sampleNotes, worstCaseNote } from "#shared/testing";

import { type Current, type Page, TagNav } from "../tag-nav.ts";

const at = (current: Current, page: Page, layer: Layer.Layer<Notes>) => ({
  props: { current, page },
  layer,
});

const withSamples = Notes.layerMemory(sampleNotes);

export const TagNavCases = Case.make(TagNav, {
  loading: at("allNotes", "list", Notes.layerPending),
  failed: at("allNotes", "list", Notes.layerUnavailable()),
  empty: at("allNotes", "list", Notes.layerMemory([])),
  allNotes: at("allNotes", "list", withSamples),
  oneTag: at({ tag: "travel" }, "list", withSamples),
  onANote: at({ tag: "travel" }, "note", withSamples),
  farAlong: at(
    { tag: "travel" },
    "list",
    Notes.layerMemory([worstCaseNote, ...sampleNotes])
  ),
  withColours: at(
    { tag: "travel" },
    "list",
    Notes.layerMemory(sampleNotes, {
      colors: { travel: "#2563eb", home: "#ffffff", shopping: "#000000" },
    })
  ),
});
