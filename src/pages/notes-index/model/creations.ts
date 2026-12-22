import { Schema } from "effect";

export const Creation = Schema.Struct({
  tag: Schema.NullOr(Schema.String),
  title: Schema.String,
  id: Schema.NullOr(Schema.String),
  stage: Schema.Literals(["creating", "opening", "failed"]),
});
export type Creation = typeof Creation.Type;

// At most one for each list. A null tag is the list of all notes.
export const Creations = Schema.Array(Creation);
export type Creations = typeof Creations.Type;

export const creationIn = (creations: Creations, tag: string | null) =>
  creations.find((creation) => creation.tag === tag) ?? null;

export const isBusy = (creation: Creation | null) =>
  creation !== null && creation.stage !== "failed";

export const forgetCreation = (creations: Creations, tag: string | null) =>
  creations.filter((creation) => creation.tag !== tag);

// A create that looked failed may still have landed. Asking for the same note
// under the same id gets that one back instead of making a second.
export const startCreation = (
  creations: Creations,
  tag: string | null,
  title: string
) => {
  const last = creationIn(creations, tag);
  if (isBusy(last)) return null;
  const id = last?.title === title ? last.id : null;
  const creation: Creation = { tag, title, id, stage: "creating" };
  return { id, creations: [...forgetCreation(creations, tag), creation] };
};

const change = (
  creations: Creations,
  tag: string | null,
  changes: Partial<Creation>
): Creations =>
  creations.map((creation) =>
    creation.tag === tag ? { ...creation, ...changes } : creation
  );

export const openCreation = (creations: Creations, tag: string | null) =>
  change(creations, tag, { stage: "opening" });

export const failCreation = (
  creations: Creations,
  tag: string | null,
  id: string
) => change(creations, tag, { stage: "failed", id });

// The tags of the lists on screen before and after, undefined for other pages.
export const changeList = (
  creations: Creations,
  from: string | null | undefined,
  to: string | null | undefined
) =>
  from === to
    ? creations
    : creations.filter(
        ({ tag, stage }) => tag !== from || stage === "creating"
      );
