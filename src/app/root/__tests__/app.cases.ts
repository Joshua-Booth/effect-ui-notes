import { Layer, Option } from "effect";
import { KeyValueStore } from "effect/persistence";
import { Case } from "effect/ui/testing";

import { Notes } from "#shared/api";
import { AppRoute } from "#shared/routes";
import { atUrl, sampleNotes } from "#shared/testing";

import { App } from "../app.ts";

const at = (url: string, sidebarOpen = true) => ({
  props: {
    route: Option.getOrThrow(AppRoute.parse(url)),
    sidebarOpen,
    appleKeys: true,
  },
  layer: Layer.merge(
    atUrl(url, Notes.layerMemory(sampleNotes)),
    KeyValueStore.layerMemory
  ),
});

export const AppCases = Case.make(App, {
  index: at("/"),
  note: at("/notes/groceries"),
  notFound: at("/settings"),
  taggedMixedCase: at("/?tag=%20Shopping%20"),
  sidebarClosed: at("/", false),
});
