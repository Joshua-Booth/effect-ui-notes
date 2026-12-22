import { Option } from "effect";
import { AsyncResult } from "effect/reactivity";
import { describe, expect, it } from "vitest";

import {
  ApiUnavailable,
  type Note,
  NoteNotFound,
  summarize,
} from "#shared/api";
import { makeNote } from "#shared/testing";

import { shownNote } from "../shown-note.ts";

const saved = makeNote({ id: "groceries", title: "Groceries", version: 2 });
const older = { ...saved, version: 1, body: "Milk" };
const other = makeNote({ id: "reading", title: "Reading list" });

type Result = Parameters<typeof shownNote>[0]["result"];

const show = (result: Result, listCopy = Option.none<Note>()) =>
  shownNote({
    result,
    id: "groceries",
    listCopy: listCopy.pipe(Option.map(summarize)),
  });

describe("shownNote", () => {
  it("edits the loaded note", () => {
    expect(show(AsyncResult.success(saved))).toEqual({
      _tag: "Editor",
      note: saved,
    });
  });

  it("waits for the whole note when the list knows of a newer version", () => {
    const reloading = AsyncResult.success(older, { waiting: true });
    expect(show(reloading, Option.some(saved))).toEqual({
      _tag: "Preview",
      note: summarize(saved),
    });
    expect(show(AsyncResult.success(saved), Option.some(older))).toEqual({
      _tag: "Editor",
      note: saved,
    });
  });

  it("offers a retry, not old text, when the newer version can't load", () => {
    const offline = new ApiUnavailable({ reason: "offline" });
    const failed = AsyncResult.fail(offline, {
      previousSuccess: Option.some(AsyncResult.success(older)),
    });
    expect(show(failed, Option.some(saved))).toEqual({
      _tag: "Failed",
      error: Option.some(offline),
      waiting: false,
    });
  });

  it("keeps its own copy when the list's has the same version", () => {
    const listCopy = { ...saved, title: "Groceries (from the list)" };
    expect(show(AsyncResult.success(saved), Option.some(listCopy))).toEqual({
      _tag: "Editor",
      note: saved,
    });
  });

  it("previews the list's copy before anything loads, and only for this note", () => {
    expect(show(AsyncResult.initial(true), Option.some(saved))).toEqual({
      _tag: "Preview",
      note: summarize(saved),
    });
    expect(show(AsyncResult.initial(true), Option.some(other))).toEqual({
      _tag: "Loading",
    });
  });

  it("never shows another note's copy while this one loads", () => {
    expect(show(AsyncResult.success(other, { waiting: true }))).toEqual({
      _tag: "Loading",
    });
  });

  it("shows the problem when the note never loaded", () => {
    const missing = new NoteNotFound({ id: "groceries" });
    expect(show(AsyncResult.fail(missing))).toEqual({
      _tag: "Failed",
      error: Option.some(missing),
      waiting: false,
    });
  });

  it("keeps the editor when a refetch fails after the note loaded", () => {
    const failed = AsyncResult.fail(new ApiUnavailable({ reason: "offline" }), {
      previousSuccess: Option.some(AsyncResult.success(saved)),
    });
    expect(show(failed)).toEqual({ _tag: "Editor", note: saved });
  });
});
