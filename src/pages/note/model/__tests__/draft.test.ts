import { DateTime, Schema } from "effect";
import { describe, expect, it } from "vitest";

import type { Note } from "#shared/api";

import {
  blocksLeaving,
  canAutosave,
  canSave,
  draftFrom,
  hasPendingTag,
  isDirty,
  isOwnSave,
  leaveStep,
  NoteEditorModel,
  pendingTagProblem,
  saveStatus,
  shownProblem,
  takesNewer,
  takesOwnSave,
  toDraft,
  unsaved,
  withLost,
  withTag,
  pickTags,
} from "../draft.ts";
import { Leave } from "../leave.ts";
import { SaveProblem } from "../save-problem.ts";

const unavailable = SaveProblem.Unavailable({ reason: "offline" });

const note: Note = {
  id: "n1",
  title: "Groceries",
  body: "Milk",
  tags: ["shopping"],
  pinned: false,
  version: 3,
  updatedAt: DateTime.makeUnsafe("2026-12-01T09:00:00Z"),
};

const model = (changes: Partial<NoteEditorModel> = {}): NoteEditorModel => ({
  ...draftFrom(note),
  tagInput: "",
  tagsOpen: false,
  titleRefusals: 0,
  tagRefusals: 0,
  edits: 0,
  saving: false,
  online: true,
  reconnected: false,
  problem: null,
  leave: null,
  ...changes,
});

const attempt = { _tag: "Navigate", href: "/", replace: false } as const;

describe("NoteEditorModel", () => {
  it("survives encoding and decoding, held navigation included", () => {
    const held = model({
      body: "Oat milk",
      problem: SaveProblem.Unavailable({ reason: "offline" }),
      leave: Leave.Asking({ attempt }),
    });
    const encoded = Schema.encodeSync(NoteEditorModel)(held);
    const decode = Schema.decodeUnknownSync(NoteEditorModel);
    expect(decode(encoded)).toEqual(held);
    expect(() => decode({ ...encoded, leave: { _tag: "Asking" } })).toThrow();
  });
});

describe("isDirty", () => {
  it("ignores spaces around the title", () => {
    expect(isDirty(model({ title: " Groceries " }))).toBe(false);
  });
  it("sees a changed body or tag list", () => {
    expect(isDirty(model({ body: "Oat milk" }))).toBe(true);
    expect(isDirty(model({ tags: ["home", "shopping"] }))).toBe(true);
    expect(isDirty(model({ tags: ["home"] }))).toBe(true);
    expect(isDirty(model({ tags: ["shopping", "work"] }))).toBe(true);
    const twoTags = { ...note, tags: ["home", "shopping"] };
    expect(isDirty(model({ base: twoTags, tags: ["home", "work"] }))).toBe(
      true
    );
    expect(isDirty(model({ base: twoTags, tags: ["home"] }))).toBe(true);
  });
});

describe("canSave", () => {
  it("refuses while saving, with no changes, or with a bad title", () => {
    expect(canSave(model())).toBe(false);
    expect(canSave(model({ body: "Oat", saving: true }))).toBe(false);
    expect(canSave(model({ body: "Oat", title: "  " }))).toBe(false);
  });
  it("lets an unreachable server be retried, but not a conflict", () => {
    const changed = { body: "Oat" };
    expect(
      canSave(
        model({
          ...changed,
          problem: SaveProblem.Unavailable({ reason: "offline" }),
        })
      )
    ).toBe(true);
    expect(
      canSave(
        model({ ...changed, problem: SaveProblem.Conflict({ current: note }) })
      )
    ).toBe(false);
  });
});

describe("pickTags", () => {
  it("keeps the picked tags in order, and clears the text and closes the list once one is added", () => {
    expect(
      pickTags(model({ tagInput: "ur", tagsOpen: true }), [
        "shopping",
        "Urgent",
        "home",
      ])
    ).toEqual({
      tags: ["home", "shopping", "urgent"],
      tagInput: "",
      tagsOpen: false,
    });
  });

  it("keeps the typed text and the list when a tag is taken off", () => {
    expect(pickTags(model({ tagInput: "ur", tagsOpen: true }), [])).toEqual({
      tags: [],
      tagInput: "ur",
      tagsOpen: true,
    });
  });

  it("keeps the typed text when the selection stays the same size", () => {
    expect(pickTags(model({ tagInput: "ur" }), ["home"])).toEqual({
      tags: ["home"],
      tagInput: "ur",
      tagsOpen: false,
    });
  });
});

describe("withTag", () => {
  it("adds the normalised tag in order", () => {
    expect(withTag(model({ tagInput: "  Home  Office " }))).toEqual([
      "home office",
      "shopping",
    ]);
  });
  it("doesn't add a tag twice", () => {
    expect(withTag(model({ tagInput: "SHOPPING" }))).toEqual(["shopping"]);
  });
});

describe("toDraft", () => {
  it("saves the trimmed title with the version the draft started from", () => {
    expect(toDraft(model({ title: " Shop " }))).toEqual({
      title: "Shop",
      body: "Milk",
      tags: ["shopping"],
      version: 3,
    });
  });
});

describe("saveStatus", () => {
  it("puts saving before problems, and problems before changes", () => {
    expect(
      saveStatus(model({ saving: true, problem: SaveProblem.Failed() }))
    ).toBe("saving");
    expect(
      saveStatus(model({ body: "x", problem: SaveProblem.Failed() }))
    ).toBe("notSaved");
    expect(saveStatus(model({ body: "x" }))).toBe("unsaved");
    expect(saveStatus(model({ body: "x", tagInput: "urgent" }))).toBe(
      "unsaved"
    );
    expect(saveStatus(model({ tagInput: "urgent" }))).toBe("tagNotAdded");
    expect(saveStatus(model())).toBe("saved");
  });
  it("says offline changes will save later, unless only the user can fix them", () => {
    const offline = { online: false, body: "x" };
    expect(saveStatus(model(offline))).toBe("offline");
    expect(saveStatus(model({ ...offline, problem: unavailable }))).toBe(
      "offline"
    );
    expect(
      saveStatus(model({ ...offline, problem: SaveProblem.Deleted() }))
    ).toBe("notSaved");
    expect(saveStatus(model({ ...offline, saving: true }))).toBe("saving");
    expect(saveStatus(model({ online: false }))).toBe("saved");
  });
});

describe("shownProblem", () => {
  const conflict = SaveProblem.Conflict({ current: note });
  it("shows every problem online", () => {
    expect(shownProblem(model({ problem: unavailable }))).toEqual(unavailable);
    expect(shownProblem(model())).toBeNull();
  });
  it("hides only an unreachable server while offline", () => {
    const offline = (problem: SaveProblem | null) =>
      shownProblem(model({ online: false, problem }));
    expect(offline(unavailable)).toBeNull();
    expect(offline(null)).toBeNull();
    expect(offline(conflict)).toEqual(conflict);
    expect(offline(SaveProblem.Deleted())).toEqual(SaveProblem.Deleted());
    expect(offline(SaveProblem.Failed())).toEqual(SaveProblem.Failed());
  });
});

describe("hasPendingTag", () => {
  it("sees typed text that would add a tag", () => {
    expect(hasPendingTag(model({ tagInput: " Urgent " }))).toBe(true);
    expect(hasPendingTag(model({ tagInput: "x".repeat(40) }))).toBe(true);
  });
  it("ignores a blank box or a tag the note already has", () => {
    expect(hasPendingTag(model())).toBe(false);
    expect(hasPendingTag(model({ tagInput: "   " }))).toBe(false);
    expect(hasPendingTag(model({ tagInput: " SHOPPING " }))).toBe(false);
  });
});

describe("unsaved", () => {
  it("names changes before a typed tag", () => {
    expect(unsaved(model({ body: "x", tagInput: "urgent" }))).toBe("changes");
    expect(unsaved(model({ tagInput: "urgent" }))).toBe("tag");
    expect(unsaved(model())).toBeNull();
  });
});

describe("blocksLeaving", () => {
  it("holds a block while anything is unsaved or saving", () => {
    expect(blocksLeaving(model({ body: "x" }), false)).toBe(true);
    expect(blocksLeaving(model({ tagInput: "urgent" }), false)).toBe(true);
    expect(blocksLeaving(model({ saving: true }), false)).toBe(true);
    expect(blocksLeaving(model(), false)).toBe(false);
  });
  it("keeps the block while leaving waits or asks", () => {
    for (const leave of [
      Leave.SavingFirst({ attempt }),
      Leave.Asking({ attempt }),
    ]) {
      expect(blocksLeaving(model({ body: "x", leave }), false)).toBe(true);
    }
  });
  it("lets go once the user leaves without saving", () => {
    const leave = Leave.Discarded();
    expect(blocksLeaving(model({ body: "x", leave }), false)).toBe(false);
    expect(blocksLeaving(model({ saving: true, leave }), false)).toBe(false);
  });
  it("lets go while the note is being deleted, saved or not", () => {
    expect(blocksLeaving(model({ body: "x" }), true)).toBe(false);
    expect(blocksLeaving(model({ saving: true }), true)).toBe(false);
    expect(
      blocksLeaving(
        model({ body: "x", leave: Leave.Asking({ attempt }) }),
        true
      )
    ).toBe(false);
  });
});

describe("leaveStep", () => {
  it("waits for a running save", () => {
    expect(leaveStep(model({ body: "x", saving: true }), false)).toBe("wait");
  });
  it("saves a draft that can be saved, even after the server was down", () => {
    expect(leaveStep(model({ body: "x" }), false)).toBe("save");
    expect(leaveStep(model({ body: "x", tagInput: "urgent" }), false)).toBe(
      "save"
    );
    expect(
      leaveStep(
        model({
          body: "x",
          problem: SaveProblem.Unavailable({ reason: "offline" }),
        }),
        false
      )
    ).toBe("save");
  });
  it("asks when what's unsaved can't be saved", () => {
    expect(leaveStep(model({ title: " " }), false)).toBe("ask");
    expect(
      leaveStep(
        model({ body: "x", problem: SaveProblem.Conflict({ current: note }) }),
        false
      )
    ).toBe("ask");
    expect(leaveStep(model({ tagInput: "urgent" }), false)).toBe("ask");
  });
  it("leaves when nothing is unsaved", () => {
    expect(leaveStep(model(), false)).toBe("leave");
  });
  it("leaves a note being deleted without saving, waiting or asking", () => {
    expect(leaveStep(model({ body: "x", saving: true }), true)).toBe("leave");
    expect(leaveStep(model({ body: "x" }), true)).toBe("leave");
    expect(leaveStep(model({ title: " " }), true)).toBe("leave");
  });
});

describe("canAutosave", () => {
  it("autosaves a draft that can be saved and has no problem", () => {
    expect(canAutosave(model({ body: "x" }), false)).toBe(true);
    expect(canAutosave(model(), false)).toBe(false);
    expect(
      canAutosave(model({ body: "x", problem: SaveProblem.Failed() }), false)
    ).toBe(false);
  });
  it("stops autosaving while the note is being deleted", () => {
    expect(canAutosave(model({ body: "x" }), true)).toBe(false);
  });
  it("holds autosave while offline", () => {
    expect(canAutosave(model({ body: "x", online: false }), false)).toBe(false);
  });
});

describe("pendingTagProblem", () => {
  it("checks the typed tag against the note's tags", () => {
    expect(pendingTagProblem(model({ tagInput: "  " }))).toBe("empty");
    expect(pendingTagProblem(model({ tagInput: "home" }))).toBeNull();
  });
});

describe("takesNewer", () => {
  const newer = { ...note, body: "Oat milk", version: 4 };

  it("takes a newer copy of the same note when nothing would be lost", () => {
    expect(takesNewer(model(), newer)).toBe(true);
    expect(takesNewer(model({ tagInput: "  " }), newer)).toBe(true);
  });

  it.each([
    ["the same version", model(), { ...newer, version: 3 }],
    ["an older version", model(), { ...newer, version: 2 }],
    ["another note", model(), { ...newer, id: "n2" }],
    ["unsaved edits", model({ body: "Milk, eggs" }), newer],
    ["a tag being typed", model({ tagInput: "food" }), newer],
    ["a save running", model({ saving: true }), newer],
    [
      "a problem on screen",
      model({ problem: SaveProblem.Unavailable({ reason: "offline" }) }),
      newer,
    ],
  ])("keeps the draft for %s", (_, current, incoming) => {
    expect(takesNewer(current, incoming)).toBe(false);
  });
});

describe("a save that lost its answer", () => {
  const sent = {
    title: "Groceries",
    body: "Oat",
    tags: ["shopping"],
    version: 3,
  };
  const landed: Note = { ...note, body: "Oat", version: 4 };
  const afterLoss = (changes: Partial<NoteEditorModel> = {}) =>
    model({ body: "Oat", lost: [sent], problem: unavailable, ...changes });

  it("remembers each draft the server may hold once", () => {
    expect(withLost([], sent, unavailable)).toEqual([sent]);
    expect(withLost([sent], sent, SaveProblem.Failed())).toEqual([sent]);
    const other = { ...sent, body: "Oat milk" };
    expect(withLost([sent], other, unavailable)).toEqual([sent, other]);
    expect(withLost([], sent, SaveProblem.Deleted())).toEqual([]);
    expect(
      withLost([], sent, SaveProblem.Conflict({ current: landed }))
    ).toEqual([]);
  });

  it("is the server's next version with just what was sent", () => {
    expect(isOwnSave(afterLoss(), landed)).toBe(true);
    expect(isOwnSave(model({ body: "Oat" }), landed)).toBe(false);
    for (const other of [
      { ...landed, version: 5 },
      { ...landed, id: "n2" },
      { ...landed, title: "Shopping" },
      { ...landed, body: "Oat milk" },
      { ...landed, tags: [] },
    ]) {
      expect(isOwnSave(afterLoss(), other)).toBe(false);
    }
  });

  it("is taken while no save runs and no conflict is on screen", () => {
    expect(takesOwnSave(afterLoss(), landed)).toBe(true);
    expect(takesOwnSave(afterLoss({ saving: true }), landed)).toBe(false);
    const problem = SaveProblem.Conflict({ current: landed });
    expect(takesOwnSave(afterLoss({ problem }), landed)).toBe(false);
  });

  it("leaves the draft unsaved, even back at the text it started from", () => {
    expect(isDirty(afterLoss())).toBe(true);
    expect(isDirty(afterLoss({ body: note.body }))).toBe(true);
    expect(canSave(afterLoss({ body: note.body }))).toBe(true);
  });
});
