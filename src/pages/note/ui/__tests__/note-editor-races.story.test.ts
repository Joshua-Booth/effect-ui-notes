import { assert, describe, expect, it } from "@effect/vitest";
import { Arbitrary, Effect, Schema } from "effect";
import { Router } from "effect/ui";
import { HtmlCommand } from "effect/ui/html";
import { Story } from "effect/ui/testing";

import type { Note, NoteDraft } from "#shared/api";

import { SaveNote } from "../../api/save-note.ts";
import {
  blocksLeaving,
  type NoteEditorModel,
  saveStatus,
  unsaved,
} from "../../model/draft.ts";
import { askingToLeave, savingToLeave } from "../../model/leave.ts";
import { NoteEditorMessage as Msg } from "../../model/messages.ts";
import { SaveProblem } from "../../model/save-problem.ts";
import { NoteEditorNoDeps } from "../note-editor.ts";
import { note, theirs, toIndex, oatMilk } from "./note-editor.cases.ts";

const props = { note, deleting: false };
const block = 'effect/ui/Router/blocked:"note-editor"';
const connectivity = "effect/ui/html/connectivity";
const retry = Router.Retry.make({ attempt: toIndex });

const start = Story.make(NoteEditorNoDeps, props);

const savedFrom = (draft: NoteDraft): Note => ({
  ...note,
  ...draft,
  version: draft.version + 1,
});

const saveOf = (body: string, tags: ReadonlyArray<string>, version = 1) =>
  SaveNote.make({
    id: note.id,
    draft: { title: note.title, body, tags, version },
  });

const saveName = saveOf("", []).name;

const saveResults = (draft: NoteDraft) => [
  Msg.SucceededSaveNote({ note: savedFrom(draft) }),
  Msg.FailedSaveNote({
    draft,
    problem: SaveProblem.Conflict({
      current: { ...theirs, version: draft.version + 1 },
    }),
  }),
  Msg.FailedSaveNote({
    draft,
    problem: SaveProblem.Unavailable({ reason: "offline" }),
  }),
];

// A conflict with the very draft it sent is the editor's own save if an earlier
// answer was lost, and somebody else's if not.
const ownSave = (draft: NoteDraft) =>
  Msg.FailedSaveNote({
    draft,
    problem: SaveProblem.Conflict({ current: savedFrom(draft) }),
  });

const rareSaveResults = (draft: NoteDraft) => [
  ...saveResults(draft),
  ownSave(draft),
  ownSave(draft),
  Msg.FailedSaveNote({ draft, problem: SaveProblem.Deleted() }),
];

const typing = [
  Msg.UpdatedBody({ body: "Oat milk" }),
  Msg.UpdatedTagInput({ value: "urgent" }),
  Msg.SubmittedTag(),
  Msg.RequestedSave(),
  Msg.ClickedKeepMine(),
  Msg.ClickedLeaveWithoutSaving(),
  Msg.ClickedStay(),
];

const moves = (model: NoteEditorModel) =>
  blocksLeaving(model, false)
    ? [...typing, Msg.AttemptedLeave({ attempt: toIndex })]
    : typing;

const movesWithConnection = (model: NoteEditorModel) => [
  ...moves(model),
  Msg.UpdatedBody({ body: note.body }),
  Msg.ChangedConnectivity({ online: !model.online }),
];

const finishesLeave = (before: NoteEditorModel, message: Msg) => {
  switch (message._tag) {
    case "AttemptedLeave":
      return true;
    case "SucceededSaveNote":
    case "FailedSaveNote":
      return savingToLeave(before.leave) !== null;
    case "ChangedConnectivity":
      return askingToLeave(before.leave) !== null;
    default:
      return false;
  }
};

const leftNow = (
  before: NoteEditorModel,
  after: NoteEditorModel,
  message: Msg
) => after.leave === null && finishesLeave(before, message);

const pickFrom = <A>(items: ReadonlyArray<A>) =>
  Arbitrary.map(
    Arbitrary.schema(
      Schema.Int.check(
        Schema.isBetween({ minimum: 0, maximum: items.length - 1 })
      )
    ),
    (index) => items[index]!
  );

const editorRules = {
  invariant: ({
    model,
    pending,
  }: {
    readonly model: NoteEditorModel;
    readonly pending: ReadonlyArray<{
      readonly command: { readonly name: string };
    }>;
  }) => {
    const saves = pending.filter(({ command }) => command.name === saveName);
    assert.isAtMost(saves.length, 1);
    assert.strictEqual(model.saving, saves.length === 1);
    if (saveStatus(model) === "saved") assert.isNull(unsaved(model));
  },
  transition: ({
    after,
    before,
    message,
  }: {
    readonly before: NoteEditorModel;
    readonly after: NoteEditorModel;
    readonly message: Msg;
  }) => {
    assert.isAtLeast(after.base.version, before.base.version);
    if (leftNow(before, after, message)) assert.isNull(unsaved(after));
  },
};

const conflicted = Effect.gen(function* () {
  const s = yield* start;
  s.send(Msg.UpdatedBody({ body: "Oat milk" }))
    .send(Msg.RequestedSave())
    .expectExact(SaveNote)
    .resolve(
      SaveNote,
      Msg.FailedSaveNote({
        draft: oatMilk,
        problem: SaveProblem.Conflict({ current: theirs }),
      })
    );
  return s;
});

// Trying thousands of orders takes a while on a busy machine.
const timeout = 30_000;

describe("NoteEditor under repeated and overlapping input", { timeout }, () => {
  it.effect(
    "saves once when Save is pressed twice with a tag still in the box, then says the tag isn't added",
    () =>
      Effect.gen(function* () {
        const s = yield* start;
        s.send(Msg.UpdatedBody({ body: "Oat milk" }))
          .send(Msg.UpdatedTagInput({ value: "urgent" }))
          .send(Msg.RequestedSave())
          .expectExact(saveOf("Oat milk", ["shopping"]))
          .keepPending(SaveNote)
          .send(Msg.RequestedSave());
        assert.lengthOf(s.pending, 1);

        s.resolve(
          SaveNote,
          Msg.SucceededSaveNote({
            note: { ...note, body: "Oat milk", version: 2 },
          })
        ).expectNone();
        assert.strictEqual(saveStatus(s.model), "tagNotAdded");
        assert.strictEqual(unsaved(s.model), "tag");
        assert.deepStrictEqual(s.subscriptions, [connectivity, block]);
      })
  );

  it.effect(
    "saves nothing when Save is pressed with only a tag in the box, and keeps saying so",
    () =>
      Effect.gen(function* () {
        const s = yield* start;
        s.send(Msg.UpdatedTagInput({ value: "urgent" }))
          .send(Msg.RequestedSave())
          .send(Msg.RequestedSave())
          .expectNone();

        assert.strictEqual(saveStatus(s.model), "tagNotAdded");
        assert.deepStrictEqual(s.subscriptions, [connectivity, block]);
      })
  );

  it.effect(
    "saves once when the autosave timer and a click land together",
    () =>
      Effect.gen(function* () {
        const s = yield* start;
        s.send(Msg.UpdatedBody({ body: "Oat milk" }))
          .subscription("autosave:1", Msg.RequestedSave())
          .expectExact(saveOf("Oat milk", ["shopping"]))
          .keepPending(SaveNote)
          .send(Msg.RequestedSave());
        assert.lengthOf(s.pending, 1);

        s.resolve(
          SaveNote,
          Msg.SucceededSaveNote({
            note: { ...note, body: "Oat milk", version: 2 },
          })
        ).expectNone();
        assert.strictEqual(saveStatus(s.model), "saved");
      })
  );

  it.effect("adds a tag once when Enter is pressed twice in the tag box", () =>
    Effect.gen(function* () {
      const s = yield* start;
      s.send(Msg.UpdatedTagInput({ value: "Urgent" }))
        .send(Msg.SubmittedTag())
        .send(Msg.SubmittedTag())
        .expectNone();

      assert.deepStrictEqual(s.model.tags, ["shopping", "urgent"]);
      assert.strictEqual(s.model.edits, 1);
      assert.deepStrictEqual(s.subscriptions, [
        connectivity,
        "autosave:1",
        block,
      ]);
    })
  );

  it.effect(
    "saves a tag added while a save is running in the save after it",
    () =>
      Effect.gen(function* () {
        const s = yield* start;
        s.send(Msg.UpdatedBody({ body: "Oat milk" }))
          .send(Msg.RequestedSave())
          .expectExact(saveOf("Oat milk", ["shopping"]))
          .keepPending(SaveNote)
          .send(Msg.UpdatedTagInput({ value: "urgent" }))
          .send(Msg.SubmittedTag());
        assert.lengthOf(s.pending, 1);
        assert.strictEqual(saveStatus(s.model), "saving");

        s.resolve(
          SaveNote,
          Msg.SucceededSaveNote({
            note: { ...note, body: "Oat milk", version: 2 },
          })
        );
        assert.strictEqual(saveStatus(s.model), "unsaved");
        assert.deepStrictEqual(s.subscriptions, [
          connectivity,
          "autosave:2",
          block,
        ]);
        s.subscription("autosave:2", Msg.RequestedSave())
          .expectExact(saveOf("Oat milk", ["shopping", "urgent"], 2))
          .resolve(
            SaveNote,
            Msg.SucceededSaveNote({
              note: {
                ...note,
                body: "Oat milk",
                tags: ["shopping", "urgent"],
                version: 3,
              },
            })
          );
        assert.strictEqual(saveStatus(s.model), "saved");
      })
  );

  it.effect("sends one save when Keep my version is clicked twice", () =>
    Effect.gen(function* () {
      const s = yield* conflicted;
      s.send(Msg.ClickedKeepMine())
        .expectExact(saveOf("Oat milk", ["shopping"], theirs.version))
        .keepPending(SaveNote)
        .send(Msg.ClickedKeepMine());
      assert.lengthOf(s.pending, 1);

      s.resolve(
        SaveNote,
        Msg.SucceededSaveNote({
          note: { ...note, body: "Oat milk", version: 3 },
        })
      ).expectNone();
      assert.strictEqual(s.model.base.version, 3);
    })
  );

  it.effect("leaves once when Leave without saving is clicked twice", () =>
    Effect.gen(function* () {
      const s = yield* start;
      s.send(Msg.UpdatedTitle({ title: " " }))
        .send(Msg.AttemptedLeave({ attempt: toIndex }))
        .expectExact(HtmlCommand.Focus)
        .resolve(HtmlCommand.Focus, { found: true })
        .send(Msg.ClickedLeaveWithoutSaving())
        .expectExact(retry)
        .keepPending(Router.Retry)
        .send(Msg.ClickedLeaveWithoutSaving());
      assert.lengthOf(s.pending, 1);

      s.resolve(Router.Retry, "navigated").expectNone();
    })
  );

  it("never saves twice at once, never leaves with work nobody saved or dropped, and never moves to an older version", () => {
    const explored = Story.explore(NoteEditorNoDeps, props, {
      ...editorRules,
      messages: moves,
      commands: [
        [SaveNote, { success: ({ draft }) => saveResults(draft) }],
        [HtmlCommand.Focus, { success: [{ found: true }] }],
        [Router.Retry, { success: ["navigated"] }],
      ],
      depth: 5,
      states: 100_000,
    });
    expect(explored.states).toBeGreaterThan(1000);
  });

  it.effect("keeps those rules over long random sessions", () =>
    Story.check(NoteEditorNoDeps, props, {
      ...editorRules,
      messages: (model) => pickFrom(movesWithConnection(model)),
      commands: [
        [
          SaveNote,
          { success: ({ draft }) => pickFrom(rareSaveResults(draft)) },
        ],
        [HtmlCommand.Focus, { success: Arbitrary.Constant({ found: true }) }],
        [Router.Retry, { success: Arbitrary.Constant("navigated" as const) }],
      ],
      seed: 20261203,
      runs: 600,
      // Short sessions never get as far as a save that finds its own copy.
      size: 100,
    })
  );
});
