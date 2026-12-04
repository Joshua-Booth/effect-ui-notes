import type { NoteEditorModel } from "../../model/draft.ts";

import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { Router } from "effect/ui";
import { HtmlCommand } from "effect/ui/html";
import { Story } from "effect/ui/testing";

import { SaveNote } from "../../api/save-note.ts";
import { askingToLeave, Leave, savingToLeave } from "../../model/leave.ts";
import { NoteEditorMessage as Msg } from "../../model/messages.ts";
import { SaveProblem } from "../../model/save-problem.ts";
import { NoteEditorNoDeps } from "../note-editor.ts";
import { note, theirs, toIndex } from "./note-editor.cases.ts";

const saved = { ...note, body: "Oat milk", version: 2 };
const block = 'effect/ui/Router/blocked:"note-editor"';
const connectivity = "effect/ui/html/connectivity";
const retry = Router.Retry.make({ attempt: toIndex });

describe("NoteEditor", () => {
  it.effect("saves with the version the draft started from", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(NoteEditorNoDeps, { note, deleting: false });
      s.send(Msg.UpdatedBody({ body: "Oat milk" }));
      assert.deepStrictEqual(s.subscriptions, [
        connectivity,
        "autosave:1",
        block,
      ]);

      s.subscription("autosave:1", Msg.RequestedSave()).expectExact(
        SaveNote.make({
          id: "n1",
          draft: {
            title: "Groceries",
            body: "Oat milk",
            tags: ["shopping"],
            version: 1,
          },
        })
      );

      s.resolve(SaveNote, Msg.SucceededSaveNote({ note: saved }));
      assert.strictEqual(s.model.base.version, 2);
      assert.deepStrictEqual(s.subscriptions, [connectivity]);
    })
  );

  it.effect("never sends a second save while one is in flight", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(NoteEditorNoDeps, { note, deleting: false });
      s.send(Msg.UpdatedBody({ body: "Oat" }))
        .send(Msg.RequestedSave())
        .expectExact(SaveNote)
        .keepPending(SaveNote)
        .send(Msg.UpdatedBody({ body: "Oat milk" }))
        .send(Msg.RequestedSave())
        .expectExact(SaveNote)
        .resolve(
          SaveNote,
          Msg.SucceededSaveNote({ note: { ...note, body: "Oat", version: 2 } })
        );

      assert.deepStrictEqual(s.subscriptions, [
        connectivity,
        "autosave:2",
        block,
      ]);
      s.send(Msg.RequestedSave())
        .expectExact(
          SaveNote.make({
            id: "n1",
            draft: {
              title: "Groceries",
              body: "Oat milk",
              tags: ["shopping"],
              version: 2,
            },
          })
        )
        .resolve(
          SaveNote,
          Msg.SucceededSaveNote({ note: { ...saved, version: 3 } })
        );
    })
  );

  it.effect("trims the title it saves", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(NoteEditorNoDeps, { note, deleting: false });
      s.send(Msg.UpdatedTitle({ title: "  Weekly shop " }))
        .send(Msg.RequestedSave())
        .expectExact(
          SaveNote.make({
            id: "n1",
            draft: {
              title: "Weekly shop",
              body: "Milk",
              tags: ["shopping"],
              version: 1,
            },
          })
        )
        .resolve(
          SaveNote,
          Msg.SucceededSaveNote({
            note: { ...note, title: "Weekly shop", version: 2 },
          })
        );
    })
  );

  it.effect(
    "won't save a blank title: it takes focus to the title and counts the refusal",
    () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        s.send(Msg.UpdatedTitle({ title: "   " }))
          .send(Msg.RequestedSave())
          .expectExact(HtmlCommand.Focus)
          .resolve(HtmlCommand.Focus, { found: true });
        assert.deepStrictEqual(s.subscriptions, [connectivity, block]);
        assert.strictEqual(s.model.titleRefusals, 1);
      })
  );

  it.effect("saves a good title without counting a refusal", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(NoteEditorNoDeps, { note, deleting: false });
      s.send(Msg.UpdatedTitle({ title: "Shopping" }))
        .send(Msg.RequestedSave())
        .expectExact(SaveNote)
        .resolve(
          SaveNote,
          Msg.SucceededSaveNote({ note: { ...saved, title: "Shopping" } })
        );
      assert.strictEqual(s.model.titleRefusals, 0);
    })
  );

  it.effect("counts Enter on a tag it can't add, but not on an empty box", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(NoteEditorNoDeps, { note, deleting: false });
      s.send(Msg.SubmittedTag())
        .send(Msg.UpdatedTagInput({ value: "x".repeat(40) }))
        .send(Msg.SubmittedTag())
        .send(Msg.SubmittedTag())
        .expectNone();
      assert.strictEqual(s.model.tagRefusals, 2);
      assert.deepStrictEqual(s.model.tags, note.tags);
    })
  );

  describe("after a conflict", () => {
    const conflicted = () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        s.send(Msg.UpdatedBody({ body: "Oat milk" }))
          .send(Msg.RequestedSave())
          .expectExact(SaveNote)
          .resolve(
            SaveNote,
            Msg.FailedSaveNote({
              problem: SaveProblem.Conflict({ current: theirs }),
            })
          );
        return s;
      });

    it.effect("stops autosaving and refuses to save until it's settled", () =>
      Effect.gen(function* () {
        const s = yield* conflicted();
        assert.deepStrictEqual(s.subscriptions, [connectivity, block]);
        s.send(Msg.RequestedSave()).expectNone();
      })
    );

    it.effect("keeps mine by saving over their version", () =>
      Effect.gen(function* () {
        const s = yield* conflicted();
        s.send(Msg.ClickedKeepMine()).expectExact(
          SaveNote.make({
            id: "n1",
            draft: {
              title: "Groceries",
              body: "Oat milk",
              tags: ["shopping"],
              version: theirs.version,
            },
          })
        );
        assert.isNull(s.model.problem);
        s.resolve(
          SaveNote,
          Msg.SucceededSaveNote({ note: { ...saved, version: 3 } })
        );
      })
    );

    it.effect("takes theirs without saving anything", () =>
      Effect.gen(function* () {
        const s = yield* conflicted();
        s.send(Msg.ClickedTakeTheirs()).expectNone();
        assert.strictEqual(s.model.body, theirs.body);
        assert.strictEqual(s.model.base.version, theirs.version);
        assert.deepStrictEqual(s.subscriptions, [connectivity]);
      })
    );
  });

  it.effect(
    "retries by hand after the server was unreachable, never on its own",
    () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        s.send(Msg.UpdatedBody({ body: "Oat milk" }))
          .send(Msg.RequestedSave())
          .expectExact(SaveNote)
          .resolve(
            SaveNote,
            Msg.FailedSaveNote({
              problem: SaveProblem.Unavailable({ reason: "Failed to fetch" }),
            })
          );
        assert.deepStrictEqual(s.subscriptions, [connectivity, block]);
        s.send(Msg.RequestedSave())
          .expectExact(SaveNote)
          .resolve(SaveNote, Msg.SucceededSaveNote({ note: saved }));
      })
  );

  it.effect("can't save a note that was deleted", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(NoteEditorNoDeps, { note, deleting: false });
      s.send(Msg.UpdatedBody({ body: "Oat milk" }))
        .send(Msg.RequestedSave())
        .expectExact(SaveNote)
        .resolve(
          SaveNote,
          Msg.FailedSaveNote({ problem: SaveProblem.Deleted() })
        )
        .send(Msg.RequestedSave())
        .expectNone();
    })
  );

  describe("leaving", () => {
    const asking = (changes: Partial<NoteEditorModel>) =>
      Effect.gen(function* () {
        const s = yield* Story.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        s.given((model) => ({
          ...model,
          ...changes,
          leave: Leave.Asking({ attempt: toIndex }),
        }));
        return s;
      });

    it.effect("holds no block while everything is saved", () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        assert.deepStrictEqual(s.subscriptions, [connectivity]);
        s.send(Msg.UpdatedTagInput({ value: "  " }));
        assert.deepStrictEqual(s.subscriptions, [connectivity]);
      })
    );

    it.effect("saves the draft first, then leaves once it's saved", () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        s.send(Msg.UpdatedBody({ body: "Oat milk" }))
          .send(Msg.AttemptedLeave({ attempt: toIndex }))
          .expectExact(
            SaveNote.make({
              id: "n1",
              draft: {
                title: "Groceries",
                body: "Oat milk",
                tags: ["shopping"],
                version: 1,
              },
            })
          );
        assert.deepStrictEqual(savingToLeave(s.model.leave), toIndex);
        assert.deepStrictEqual(s.subscriptions, [connectivity, block]);

        s.resolve(SaveNote, Msg.SucceededSaveNote({ note: saved }));
        s.expectExact(retry);
        assert.deepStrictEqual(s.subscriptions, [connectivity]);
        s.resolve(Router.Retry, "navigated");
      })
    );

    it.effect("waits for a save that's already running", () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        s.send(Msg.UpdatedBody({ body: "Oat milk" }))
          .send(Msg.RequestedSave())
          .expectExact(SaveNote)
          .keepPending(SaveNote)
          .send(Msg.AttemptedLeave({ attempt: toIndex }))
          .expectExact(SaveNote)
          .resolve(SaveNote, Msg.SucceededSaveNote({ note: saved }))
          .expectExact(retry);
        assert.deepStrictEqual(s.subscriptions, [connectivity]);
        s.resolve(Router.Retry, "navigated");
      })
    );

    it.effect("saves again for changes made while a save was running", () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        s.send(Msg.UpdatedBody({ body: "Oat" }))
          .send(Msg.RequestedSave())
          .expectExact(SaveNote)
          .keepPending(SaveNote)
          .send(Msg.UpdatedBody({ body: "Oat milk" }))
          .send(Msg.AttemptedLeave({ attempt: toIndex }))
          .resolve(
            SaveNote,
            Msg.SucceededSaveNote({
              note: { ...note, body: "Oat", version: 2 },
            })
          )
          .expectExact(
            SaveNote.make({
              id: "n1",
              draft: {
                title: "Groceries",
                body: "Oat milk",
                tags: ["shopping"],
                version: 2,
              },
            })
          )
          .resolve(
            SaveNote,
            Msg.SucceededSaveNote({ note: { ...saved, version: 3 } })
          )
          .expectExact(retry)
          .resolve(Router.Retry, "navigated");
      })
    );

    it.effect("asks, and moves focus to the question, when it can't save", () =>
      Effect.gen(function* () {
        const cantSave: ReadonlyArray<Partial<NoteEditorModel>> = [
          { title: "  " },
          { title: "x".repeat(121) },
          {
            body: "Oat milk",
            problem: SaveProblem.Conflict({ current: theirs }),
          },
          { body: "Oat milk", problem: SaveProblem.Deleted() },
          { tagInput: "urgent" },
        ];
        for (const changes of cantSave) {
          const s = yield* Story.make(NoteEditorNoDeps, {
            note,
            deleting: false,
          });
          s.given((model) => ({ ...model, ...changes }))
            .send(Msg.AttemptedLeave({ attempt: toIndex }))
            .expectExact(HtmlCommand.Focus)
            .resolve(HtmlCommand.Focus, { found: true });
          assert.deepStrictEqual(askingToLeave(s.model.leave), toIndex);
          assert.include(s.subscriptions, block);
        }
      })
    );

    it.effect("asks when the save on the way out fails", () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        s.send(Msg.UpdatedBody({ body: "Oat milk" }))
          .send(Msg.AttemptedLeave({ attempt: toIndex }))
          .expectExact(SaveNote)
          .resolve(
            SaveNote,
            Msg.FailedSaveNote({
              problem: SaveProblem.Unavailable({ reason: "Failed to fetch" }),
            })
          )
          .expectExact(HtmlCommand.Focus)
          .resolve(HtmlCommand.Focus, { found: true });
        assert.deepStrictEqual(askingToLeave(s.model.leave), toIndex);
        assert.deepStrictEqual(s.subscriptions, [connectivity, block]);
      })
    );

    it.effect("saves the draft, then asks about a tag that wasn't added", () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        s.send(Msg.UpdatedBody({ body: "Oat milk" }))
          .send(Msg.UpdatedTagInput({ value: "urgent" }))
          .send(Msg.AttemptedLeave({ attempt: toIndex }))
          .expectExact(SaveNote)
          .resolve(SaveNote, Msg.SucceededSaveNote({ note: saved }))
          .expectExact(HtmlCommand.Focus)
          .resolve(HtmlCommand.Focus, { found: true });
        assert.deepStrictEqual(askingToLeave(s.model.leave), toIndex);
        assert.deepStrictEqual(s.subscriptions, [connectivity, block]);
      })
    );

    it.effect("leaves without saving, releasing the block first", () =>
      Effect.gen(function* () {
        const s = yield* asking({ title: "  " });
        s.send(Msg.ClickedLeaveWithoutSaving()).expectExact(retry);
        assert.deepStrictEqual(s.subscriptions, [connectivity]);
        assert.strictEqual(s.model.title, "  ");
        s.resolve(Router.Retry, "navigated");
      })
    );

    it.effect("stays, keeping the draft and the block", () =>
      Effect.gen(function* () {
        const s = yield* asking({ title: "  " });
        s.send(Msg.ClickedStay())
          .expectExact(HtmlCommand.Focus)
          .resolve(HtmlCommand.Focus, { found: true });
        assert.isNull(s.model.leave);
        assert.deepStrictEqual(s.subscriptions, [connectivity, block]);
        s.send(Msg.ClickedLeaveWithoutSaving()).expectNone();
      })
    );

    it.effect("takes editing while asked as staying", () =>
      Effect.gen(function* () {
        const edits = [
          Msg.UpdatedTitle({ title: "Shop" }),
          Msg.UpdatedBody({ body: "Oat milk" }),
          Msg.UpdatedTagInput({ value: "urgen" }),
          Msg.PickedTags({ tags: [] }),
        ];
        for (const edit of edits) {
          const s = yield* asking({ tagInput: "urgent" });
          s.send(edit).expectNone();
          assert.isNull(s.model.leave);
        }
      })
    );

    it.effect(
      "takes saving or settling a conflict while asked as staying",
      () =>
        Effect.gen(function* () {
          const failed = yield* asking({
            body: "Oat milk",
            problem: SaveProblem.Unavailable({ reason: "Failed to fetch" }),
          });
          failed.send(Msg.RequestedSave()).expectExact(SaveNote);
          assert.isNull(failed.model.leave);
          failed.resolve(SaveNote, Msg.SucceededSaveNote({ note: saved }));
          assert.isNull(failed.model.leave);

          const conflict = {
            body: "Oat milk",
            problem: SaveProblem.Conflict({ current: theirs }),
          };
          const kept = yield* asking(conflict);
          kept.send(Msg.ClickedKeepMine()).expectExact(SaveNote);
          assert.isNull(kept.model.leave);
          kept.resolve(SaveNote, Msg.SucceededSaveNote({ note: saved }));

          const taken = yield* asking(conflict);
          taken.send(Msg.ClickedTakeTheirs()).expectNone();
          assert.isNull(taken.model.leave);

          const tagged = yield* asking({ tagInput: "urgent" });
          tagged.send(Msg.SubmittedTag()).expectNone();
          assert.isNull(tagged.model.leave);
          assert.deepStrictEqual(tagged.model.tags, ["shopping", "urgent"]);
        })
    );

    it.effect("leaves at once when nothing is left to save", () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        s.send(Msg.AttemptedLeave({ attempt: toIndex }))
          .expectExact(retry)
          .resolve(Router.Retry, "navigated");
        assert.isNull(s.model.leave);
      })
    );
  });

  describe("while the note is being deleted", () => {
    it.effect("stops guarding and saving the draft", () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        s.send(Msg.UpdatedBody({ body: "Oat milk" }));
        assert.deepStrictEqual(s.subscriptions, [
          connectivity,
          "autosave:1",
          block,
        ]);

        s.props({ note, deleting: true });
        assert.deepStrictEqual(s.subscriptions, [connectivity]);
        s.send(Msg.RequestedSave()).expectNone();
        s.send(Msg.AttemptedLeave({ attempt: toIndex }))
          .expectExact(retry)
          .resolve(Router.Retry, "navigated");
      })
    );

    it.effect("leaves without waiting for a save that's running", () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        s.send(Msg.UpdatedBody({ body: "Oat milk" }))
          .send(Msg.RequestedSave())
          .expectExact(SaveNote)
          .keepPending(SaveNote)
          .props({ note, deleting: true })
          .send(Msg.AttemptedLeave({ attempt: toIndex }))
          .expectExact(SaveNote, retry)
          .resolve(Router.Retry, "navigated")
          .resolve(SaveNote, Msg.SucceededSaveNote({ note: saved }))
          .expectNone();
      })
    );

    it.effect("leaves after a failed save instead of asking", () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        s.send(Msg.UpdatedBody({ body: "Oat milk" }))
          .send(Msg.AttemptedLeave({ attempt: toIndex }))
          .expectExact(SaveNote)
          .props({ note, deleting: true })
          .resolve(
            SaveNote,
            Msg.FailedSaveNote({
              problem: SaveProblem.Deleted(),
            })
          )
          .expectExact(retry)
          .resolve(Router.Retry, "navigated");
        assert.isNull(s.model.leave);
      })
    );
  });

  describe("offline", () => {
    const unreachable = SaveProblem.Unavailable({ reason: "Failed to fetch" });
    const offline = Msg.ChangedConnectivity({ online: false });
    const online = Msg.ChangedConnectivity({ online: true });

    it.effect(
      "holds autosave while offline, then saves as soon as it's back online",
      () =>
        Effect.gen(function* () {
          const s = yield* Story.make(NoteEditorNoDeps, {
            note,
            deleting: false,
          });
          s.send(offline).send(Msg.UpdatedBody({ body: "Oat milk" }));
          assert.deepStrictEqual(s.subscriptions, [connectivity, block]);

          s.send(online).expectExact(SaveNote);
          assert.isTrue(s.model.saving);
          s.resolve(SaveNote, Msg.SucceededSaveNote({ note: saved }));
          assert.deepStrictEqual(s.subscriptions, [connectivity]);
        })
    );

    it.effect(
      "keeps a save that failed offline off the screen as a problem, and retries it on reconnect",
      () =>
        Effect.gen(function* () {
          const s = yield* Story.make(NoteEditorNoDeps, {
            note,
            deleting: false,
          });
          s.send(offline)
            .send(Msg.UpdatedBody({ body: "Oat milk" }))
            .send(Msg.RequestedSave())
            .expectExact(SaveNote)
            .resolve(SaveNote, Msg.FailedSaveNote({ problem: unreachable }));
          assert.deepStrictEqual(s.model.problem, unreachable);

          s.send(online).expectExact(SaveNote);
          assert.isNull(s.model.problem);
          s.resolve(SaveNote, Msg.SucceededSaveNote({ note: saved }));
        })
    );

    it.effect(
      "finishes a leave started offline once a save on reconnect goes through",
      () =>
        Effect.gen(function* () {
          const s = yield* Story.make(NoteEditorNoDeps, {
            note,
            deleting: false,
          });
          s.send(offline)
            .send(Msg.UpdatedBody({ body: "Oat milk" }))
            .send(Msg.AttemptedLeave({ attempt: toIndex }))
            .expectExact(SaveNote)
            .resolve(SaveNote, Msg.FailedSaveNote({ problem: unreachable }))
            .expectExact(HtmlCommand.Focus)
            .resolve(HtmlCommand.Focus, { found: true });
          assert.deepStrictEqual(askingToLeave(s.model.leave), toIndex);

          s.send(online).expectExact(SaveNote);
          assert.deepStrictEqual(savingToLeave(s.model.leave), toIndex);
          s.resolve(SaveNote, Msg.SucceededSaveNote({ note: saved }));
          s.expectExact(retry).resolve(Router.Retry, "navigated");
        })
    );

    it.effect("saves nothing extra when an online signal repeats", () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        s.send(Msg.UpdatedBody({ body: "Oat milk" }))
          .send(online)
          .expectNone();
        assert.isTrue(s.model.online);
      })
    );
  });
});
