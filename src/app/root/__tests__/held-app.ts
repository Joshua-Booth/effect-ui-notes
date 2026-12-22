import { Effect, Layer } from "effect";
import { AtomRegistry } from "effect/reactivity";
import { Router } from "effect/ui";
import { HtmlLocator, type HtmlPlay } from "effect/ui/html/testing";
import { Locator, TestHost } from "effect/ui/testing";

import type { Note } from "#shared/api";
import { AppRoute } from "#shared/routes";
import { sampleNotes } from "#shared/testing";

import { Held, type HeldCall, heldNotes } from "./held-notes.ts";
import { memoryStorage } from "./memory-storage.ts";

export const appAt = (url: string, seed: ReadonlyArray<Note> = sampleNotes) =>
  Layer.mergeAll(
    Router.memory({ routes: AppRoute, url }),
    AtomRegistry.layer,
    memoryStorage,
    heldNotes(seed)
  ).pipe(Layer.provideMerge(TestHost.layer()));

type AnyPlay = HtmlPlay.HtmlPlay<any, any, any, any>;

export const actionsFor = (title: string) =>
  HtmlLocator.role("button", { name: `Actions for ${title}` });
export const menuItem = (name: string) =>
  HtmlLocator.role("menuitem", { name });
export const rowLink = (title: string) =>
  HtmlLocator.role("link", { name: new RegExp(`^${title}`) });
export const body = HtmlLocator.role("textbox", { name: "Note" });
export const save = HtmlLocator.role("button", { name: "Save" });
export const status = Locator.inside(
  HtmlLocator.role("form", { name: "Edit note" }),
  Locator.and(HtmlLocator.role("status"), Locator.tag("p"))
);
export const undo = HtmlLocator.role("button", { name: "Undo" });
export const pinFailed = Locator.text("Couldn't update the pin. Try again.");
export const deletedTrip = HtmlLocator.role("dialog", {
  name: "Deleted “Trip to Wellington”.",
});
export const tripFailed = HtmlLocator.role("dialog", {
  name: "Couldn't delete “Trip to Wellington”. Try again.",
});

export const pick = Effect.fn(function* (
  play: AnyPlay,
  title: string,
  item: string
) {
  yield* play.click(actionsFor(title));
  yield* play.click(menuItem(item));
});

export const releaseAll = Effect.fn(function* (calls: ReadonlyArray<HeldCall>) {
  const held = yield* Held;
  for (const call of calls) {
    yield* held.release(call);
    yield* TestHost.settle;
  }
});

export const failAll = Effect.fn(function* (calls: ReadonlyArray<HeldCall>) {
  const held = yield* Held;
  for (const call of calls) {
    yield* held.fail(call);
    yield* TestHost.settle;
  }
});

export const releaseInTurn = Effect.fn(function* (method: HeldCall["method"]) {
  const held = yield* Held;
  for (let calls = held.waiting(method); calls.length > 0;) {
    yield* releaseAll(calls);
    calls = held.waiting(method);
  }
});

export const liveIds = Effect.gen(function* () {
  const held = yield* Held;
  return (yield* held.server.list()).notes.map((note) => note.id);
});
