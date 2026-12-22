import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { Component, Router } from "effect/ui";
import { HtmlCommand } from "effect/ui/html";
import { Story } from "effect/ui/testing";

import { ApiUnavailable, RefreshNotes } from "#shared/api";
import { AppNavigation } from "#shared/routes";

import {
  NotesIndexEvents as Events,
  NotesIndexMessage as Msg,
  NotesIndexPageNoDeps,
} from "../notes-index-page.ts";

const unreachable = new ApiUnavailable({ reason: "offline" });

describe("NotesIndexPage", () => {
  it.effect(
    "retries a failed load once, ignoring presses while it reloads",
    () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NotesIndexPageNoDeps, {
          tag: null,
          deleting: { notes: [], tags: [] },
          pins: [],
          creation: null,
        });
        s.keepPending("tags")
          .loadFailed("notes", unreachable, { waiting: true })
          .send(Msg.ClickedRetry())
          .expectNone()
          .loadFailed("notes", unreachable)
          .send(Msg.ClickedRetry())
          .expectExact(RefreshNotes.make())
          .resolve(RefreshNotes, Component.noop);
      })
  );

  it.effect("shows one tooltip at a time, never over an open menu", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(NotesIndexPageNoDeps, {
        tag: null,
        deleting: { notes: [], tags: [] },
        pins: [],
        creation: null,
      });
      s.keepPending("notes")
        .keepPending("tags")
        .send(Msg.RequestedTip({ key: "row-groceries" }))
        .send(Msg.ClosedTip({ key: "row-trip" }));
      assert.strictEqual(s.model.tip, "row-groceries");

      s.send(Msg.RequestedMenu({ id: "groceries" }));
      assert.isNull(s.model.tip);
      s.send(Msg.RequestedTip({ key: "row-trip" }));
      assert.isNull(s.model.tip);

      s.send(Msg.ClosedMenu({ id: "groceries" }))
        .send(Msg.RequestedTip({ key: "tag-options" }))
        .send(Msg.RequestedTagMenu());
      assert.isNull(s.model.tip);
      s.send(Msg.RequestedTip({ key: "row-trip" }));
      assert.isNull(s.model.tip);

      s.send(Msg.ClosedTagMenu())
        .send(Msg.RequestedTip({ key: "row-trip" }))
        .send(Msg.ClosedTip({ key: "row-trip" }));
      assert.isNull(s.model.tip);
    })
  );

  it.effect(
    "hands a delete picked from the menu to the app, closing the menu",
    () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NotesIndexPageNoDeps, {
          tag: null,
          deleting: { notes: [], tags: [] },
          pins: [],
          creation: null,
        });
        s.keepPending("notes")
          .keepPending("tags")
          .send(Msg.RequestedMenu({ id: "groceries" }))
          .send(
            Msg.PickedDelete({
              id: "groceries",
              title: "Groceries",
              focusAfter: "trip",
            })
          )
          .emitted(
            Events.RequestedDelete({ id: "groceries", title: "Groceries" })
          )
          .expectExact(HtmlCommand.Focus)
          .resolve(HtmlCommand.Focus, { found: true });
        assert.isNull(s.model.openMenu);
      })
  );

  it.effect(
    "hands a confirmed tag delete to the app and goes to all notes at once",
    () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NotesIndexPageNoDeps, {
          tag: "shopping",
          deleting: { notes: [], tags: [] },
          pins: [],
          creation: null,
        });
        s.keepPending("notes")
          .keepPending("tags")
          .send(Msg.ConfirmedDeleteTag())
          .expectNone()
          .send(Msg.PickedDeleteTag())
          .send(Msg.ConfirmedDeleteTag())
          .emitted(Events.RequestedDeleteTag({ tag: "shopping", ids: [] }))
          .expectExact(AppNavigation.Index.replace({ search: {} }))
          .resolve(Router.Replace, "navigated");
        assert.isFalse(s.model.deletingTag);
      })
  );
});
