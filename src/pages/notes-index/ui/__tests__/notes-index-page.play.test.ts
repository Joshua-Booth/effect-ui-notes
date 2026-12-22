import { layer } from "@effect/vitest";
import { DateTime, Effect, Layer } from "effect";
import { TestClock } from "effect/testing";
import { HtmlLocator, HtmlPlay } from "effect/ui/html/testing";
import { Locator, TestHost } from "effect/ui/testing";

import { Notes } from "#shared/api";
import { atUrl, sampleNotes } from "#shared/testing";

import { NotesIndexPage } from "../notes-index-page.ts";

const at = (iso: string) => DateTime.toEpochMillis(DateTime.makeUnsafe(iso));

layer(
  atUrl("/", Notes.layerMemory(sampleNotes)).pipe(
    Layer.provideMerge(TestHost.layer())
  ),
  { buildPerTest: true }
)("NotesIndexPage", (it) => {
  it.effect(
    "says how long ago each note was edited, and keeps it current",
    () =>
      Effect.gen(function* () {
        yield* TestClock.setTime(at("2026-12-01T09:05:00Z"));
        const play = yield* HtmlPlay.make(NotesIndexPage, {
          tag: null,
          search: "",
          deleting: { notes: [], tags: [] },
          pins: [],
          creation: null,
        });

        yield* play.expect(Locator.text("Edited 5 minutes ago")).toExist();
        yield* play.expect(Locator.text("Edited 2 days ago")).toExist();
        yield* play.expect(Locator.text("Edited Nov 20")).toExist();

        yield* TestClock.adjust("1 hour");
        yield* play.expect(Locator.text("Edited 1 hour ago")).toExist();
      })
  );
});

const tagOptions = HtmlLocator.role("button", { name: "Tag options" });

layer(
  atUrl("/?tag=shopping", Notes.layerMemory(sampleNotes)).pipe(
    Layer.provideMerge(TestHost.layer())
  ),
  { buildPerTest: true }
)("NotesIndexPage's tag menu", (it) => {
  it.effect(
    "asks before deleting the tag, and Cancel puts focus back on the menu button",
    () =>
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(NotesIndexPage, {
          tag: "shopping",
          search: "",
          deleting: { notes: [], tags: [] },
          pins: [],
          creation: null,
        });
        const prompt = HtmlLocator.role("group", {
          name: "Delete the tag “shopping”?",
        });

        yield* play.click(tagOptions);
        yield* play.click(
          HtmlLocator.role("menuitem", { name: "Delete tag…" })
        );
        yield* play.expect(prompt).toBeFocused();

        yield* play.click(HtmlLocator.role("button", { name: "Cancel" }));
        yield* play.expect(prompt).toBeAbsent();
        yield* play.expect(tagOptions).toBeFocused();
      })
  );
});
