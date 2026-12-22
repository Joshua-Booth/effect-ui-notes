import { Case } from "effect/ui/testing";

import { Notes } from "#shared/api";

import { CreateNoteFormMessage } from "../../model/messages.ts";
import { CreateNoteForm } from "../create-note-form.ts";

const props = { tag: null };

export const CreateNoteFormCases = Case.make(CreateNoteForm, {
  empty: { props, layer: Notes.layerMemory([]) },
  slowServer: { props, layer: Notes.layerPending },
  untitled: {
    props,
    messages: [CreateNoteFormMessage.SubmittedForm()],
    layer: Notes.layerMemory([]),
  },
  creating: {
    props,
    messages: [
      CreateNoteFormMessage.UpdatedTitle({ title: "Groceries" }),
      CreateNoteFormMessage.SubmittedForm(),
    ],
    layer: Notes.layerPending,
  },
  failed: {
    props,
    model: {
      title: "Groceries",
      submitted: true,
      failed: true,
      failedAttempt: { id: "n1", title: "Groceries", tags: [] },
      creating: false,
      refusals: 0,
    },
    layer: Notes.layerUnavailable(),
  },
});
