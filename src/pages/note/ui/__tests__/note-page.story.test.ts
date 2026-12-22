import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { Component, Router } from "effect/ui";
import { Story } from "effect/ui/testing";

import { ApiUnavailable, RefreshNotes } from "#shared/api";
import { AppNavigation } from "#shared/routes";

import {
  NotePageEvents as Events,
  NotePageMessage as Msg,
  NotePageNoDeps,
} from "../note-page.ts";

const unreachable = new ApiUnavailable({ reason: "offline" });

describe("NotePage", () => {
  it.effect(
    "retries a failed load once, ignoring presses while it reloads",
    () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NotePageNoDeps, {
          id: "n1",
          tag: null,
          pins: [],
        });
        s.keepPending("tags")
          .loadFailed("note", unreachable, { waiting: true })
          .send(Msg.ClickedRetry())
          .expectNone()
          .loadFailed("note", unreachable)
          .send(Msg.ClickedRetry())
          .expectExact(RefreshNotes.make())
          .resolve(RefreshNotes, Component.noop);
      })
  );

  it.effect(
    "hands the delete to the app and goes back to the list at once, only once",
    () =>
      Effect.gen(function* () {
        const s = yield* Story.make(NotePageNoDeps, {
          id: "groceries",
          tag: "shopping",
          pins: [],
        });
        const groceries = { id: "groceries", title: "Groceries" };
        s.keepPending("note")
          .keepPending("tags")
          .send(Msg.ClickedDelete(groceries))
          .emitted(Events.RequestedDelete(groceries))
          .expectExact(
            AppNavigation.Index.replace({ search: { tag: "shopping" } })
          );
        assert.isTrue(s.model.deleting);

        s.resolve(Router.Replace, "navigated")
          .send(Msg.ClickedDelete(groceries))
          .expectNone();
      })
  );
});
