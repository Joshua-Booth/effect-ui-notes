import { Schema } from "effect";

// A null tag is the list of all notes.
const Tag = Schema.NullOr(Schema.String);
type Tag = typeof Tag.Type;

export const Creation = Schema.Struct({
  tag: Tag,
  title: Schema.String,
  stage: Schema.Literals(["creating", "opening", "failed"]),
});
export type Creation = typeof Creation.Type;

const FailedNote = Schema.Struct({
  tag: Tag,
  title: Schema.String,
  id: Schema.String,
});
type FailedNote = typeof FailedNote.Type;

// `shown` has at most one entry for each list, which its form shows. A create
// that looked failed may still have landed, so `failed` keeps its id: asking for
// the same note under it gets that one back instead of making a second.
export const Creations = Schema.Struct({
  shown: Schema.Array(Creation),
  failed: Schema.Array(FailedNote),
});
export type Creations = typeof Creations.Type;

export const noCreations: Creations = { shown: [], failed: [] };

export const creationIn = ({ shown }: Creations, tag: Tag) =>
  shown.find((creation) => creation.tag === tag) ?? null;

export const isBusy = (creation: Creation | null) =>
  creation !== null && creation.stage !== "failed";

export const forgetCreation = (creations: Creations, tag: Tag): Creations => ({
  ...creations,
  shown: creations.shown.filter((creation) => creation.tag !== tag),
});

export const forgetFailed = (creations: Creations, id: string): Creations => ({
  ...creations,
  failed: creations.failed.filter((note) => note.id !== id),
});

const show = (creations: Creations, creation: Creation): Creations => ({
  ...creations,
  shown: [...forgetCreation(creations, creation.tag).shown, creation],
});

export const startCreation = (
  creations: Creations,
  tag: Tag,
  title: string
) => {
  if (isBusy(creationIn(creations, tag))) return null;
  const started = show(creations, { tag, title, stage: "creating" });
  const again = creations.failed.find(
    (note) => note.tag === tag && note.title === title
  );
  return again === undefined
    ? { id: null, creations: started }
    : { id: again.id, creations: forgetFailed(started, again.id) };
};

export const openCreation = (creations: Creations, tag: Tag, title: string) =>
  show(creations, { tag, title, stage: "opening" });

export const failCreation = (
  creations: Creations,
  { tag, title, id }: FailedNote
): Creations => ({
  ...show(creations, { tag, title, stage: "failed" }),
  failed: [...creations.failed, { tag, title, id }],
});

// The tags of the lists on screen before and after, undefined for other pages.
export const changeList = (
  creations: Creations,
  from: Tag | undefined,
  to: Tag | undefined
): Creations =>
  from === to
    ? creations
    : {
        ...creations,
        shown: creations.shown.filter(
          ({ tag, stage }) => tag !== from || stage === "creating"
        ),
      };
