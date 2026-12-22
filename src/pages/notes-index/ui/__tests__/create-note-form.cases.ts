import type { Creation } from "../../model/creations.ts";

import { Case } from "effect/ui/testing";

import { CreateNoteFormMessage } from "../../model/messages.ts";
import { CreateNoteForm } from "../create-note-form.ts";

const creating: Creation = {
  tag: null,
  title: "Groceries",
  stage: "creating",
};
const failed: Creation = { ...creating, stage: "failed" };

export const CreateNoteFormCases = Case.make(CreateNoteForm, {
  empty: { props: { creation: null } },
  untitled: {
    props: { creation: null },
    messages: [CreateNoteFormMessage.SubmittedForm()],
  },
  creating: { props: { creation: creating } },
  failed: { props: { creation: failed } },
});
