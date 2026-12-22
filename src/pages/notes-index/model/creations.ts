import { Schema } from "effect";

export const Creation = Schema.Struct({
  tag: Schema.NullOr(Schema.String),
  title: Schema.String,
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

export const setCreation = (creations: Creations, creation: Creation) => [
  ...forgetCreation(creations, creation.tag),
  creation,
];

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
