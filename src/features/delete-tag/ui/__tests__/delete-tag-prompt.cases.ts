import { Case } from "effect/ui/testing";

import { Notes } from "#shared/api";
import { atUrl, makeNote } from "#shared/testing";

import { DeleteTagPrompt } from "../delete-tag-prompt.ts";

const shopping = (count: number) =>
  Array.from({ length: count }, (_, index) =>
    makeNote({
      id: `list-${index}`,
      title: `List ${index + 1}`,
      tags: ["shopping"],
    })
  );

const props = { tag: "shopping" };
const at = (notes: Parameters<typeof Notes.layerMemory>[0]) =>
  atUrl("/?tag=shopping", Notes.layerMemory(notes));

export const DeleteTagPromptCases = Case.make(DeleteTagPrompt, {
  open: { props, layer: at(shopping(3)) },
  openOne: { props, layer: at(shopping(1)) },
});
