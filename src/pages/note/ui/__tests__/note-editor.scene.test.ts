import { describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { HtmlCommand } from "effect/ui/html";
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing";
import { Combobox, ComboboxEvents } from "effect/ui/kit";
import { Locator } from "effect/ui/testing";

import { SaveNote } from "../../api/save-note.ts";
import { NoteEditorMessage as Msg } from "../../model/messages.ts";
import { SaveProblem } from "../../model/save-problem.ts";
import { NoteEditorNoDeps } from "../note-editor.ts";
import { note, theirs, toIndex, oatMilk } from "./note-editor.cases.ts";

const body = HtmlLocator.role("textbox", { name: "Note" });
const title = HtmlLocator.role("textbox", { name: "Title" });
const save = HtmlLocator.role("button", { name: "Save" });
const status = Locator.and(HtmlLocator.role("status"), Locator.tag("p"));
const tagsBox = HtmlLocator.role("combobox", { name: "Tags" });
const typed = (inputValue: string) =>
  ComboboxEvents.RequestedInputValue({ inputValue, reason: "input-change" });
const removeTag = (tag: string) =>
  HtmlLocator.role("button", { name: `Remove tag ${tag}` });
const alert = HtmlLocator.role("alert");
const block = 'effect/ui/Router/blocked:"note-editor"';
const leaving = Msg.AttemptedLeave({ attempt: toIndex });

describe("NoteEditor", () => {
  it.effect("shows where the draft stands", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(NoteEditorNoDeps, {
        note,
        deleting: false,
      });
      s.expect(status)
        .toHaveText("All changes saved")
        .expect(save)
        .toHaveAttribute("aria-disabled", "true")
        .type(body, "Oat milk")
        .expect(status)
        .toHaveText("Unsaved changes")
        .click(save)
        .expectExact(SaveNote)
        .expect(status)
        .toHaveText("Saving…")
        .resolve(
          SaveNote,
          Msg.SucceededSaveNote({
            note: { ...note, body: "Oat milk", version: 2 },
          })
        )
        .expect(status)
        .toHaveText("All changes saved");
    })
  );

  it.effect("explains a blank title and keeps Save off", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(NoteEditorNoDeps, {
        note,
        deleting: false,
      });
      s.type(title, " ")
        .expect(Locator.text("Give the note a title."))
        .toExist()
        .expect(title)
        .toHaveAttribute("aria-invalid", "true")
        .expect(save)
        .toHaveAttribute("aria-disabled", "true");
    })
  );

  it.effect("shows their version after a conflict and can take it", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(NoteEditorNoDeps, {
        note,
        deleting: false,
      });
      s.type(body, "Oat milk")
        .submit(body)
        .resolve(
          SaveNote,
          Msg.FailedSaveNote({
            draft: oatMilk,
            problem: SaveProblem.Conflict({ current: theirs }),
          })
        )
        .expect(
          Locator.text(
            "This note changed on another device or tab while you were editing."
          )
        )
        .toExist()
        .expect(Locator.text(theirs.body))
        .toExist()
        .expect(HtmlLocator.role("list", { name: "Tags" }))
        .toHaveText("shoppingurgent")
        .click(HtmlLocator.role("button", { name: "Use the saved version" }))
        .expect(body)
        .toHaveValue(theirs.body)
        .expect(alert)
        .toBeAbsent();
    })
  );

  it.effect("offers to try again when the server can't be reached", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(NoteEditorNoDeps, {
        note,
        deleting: false,
      });
      s.type(body, "Oat milk")
        .submit(body)
        .resolve(
          SaveNote,
          Msg.FailedSaveNote({
            draft: oatMilk,
            problem: SaveProblem.Unavailable({ reason: "Failed to fetch" }),
          })
        )
        .expect(
          Locator.text(
            "Couldn't reach the server. Your changes are still here."
          )
        )
        .toExist()
        .expect(body)
        .toHaveValue("Oat milk")
        .click(HtmlLocator.role("button", { name: "Try again" }))
        .expectExact(SaveNote)
        .resolve(
          SaveNote,
          Msg.SucceededSaveNote({
            note: { ...note, body: "Oat milk", version: 2 },
          })
        )
        .expect(Locator.text("All changes saved"))
        .toExist();
    })
  );

  it.effect("says when the saved version has no tags", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(NoteEditorNoDeps, {
        note,
        deleting: false,
      });
      s.type(body, "Oat milk")
        .submit(body)
        .resolve(
          SaveNote,
          Msg.FailedSaveNote({
            draft: oatMilk,
            problem: SaveProblem.Conflict({ current: { ...theirs, tags: [] } }),
          })
        )
        .expect(Locator.text("No tags"))
        .toExist();
    })
  );

  it.effect("says when a typed tag hasn't been added", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(NoteEditorNoDeps, {
        note,
        deleting: false,
      });
      s.childEmit(Combobox, "tags", typed("urgent"))
        .expect(status)
        .toHaveText("Tag not added yet")
        .childEmit(
          Combobox,
          "tags",
          ComboboxEvents.Picked({
            value: ["shopping", "urgent"],
            reason: "item-press",
          })
        )
        .expect(status)
        .toHaveText("Unsaved changes")
        .expect(removeTag("urgent"))
        .toExist()
        .expect(tagsBox)
        .toHaveValue("");
    })
  );

  it.effect(
    "offers the note's missing tags that match, then to create the typed one",
    () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(NoteEditorNoDeps, {
          note,
          deleting: false,
          colors: { shopping: null, home: "#2563eb", "home office": null },
        });
        s.childEmit(Combobox, "tags", typed("ho"))
          .childEmit(
            Combobox,
            "tags",
            ComboboxEvents.RequestedOpen({ reason: "input-change" })
          )
          .expect(HtmlLocator.role("option"))
          .toHaveCount(3)
          .expect(HtmlLocator.role("option", { name: "home" }))
          .toExist()
          .expect(HtmlLocator.role("option", { name: "home office" }))
          .toExist()
          .expect(HtmlLocator.role("option", { name: "Create “ho”" }))
          .toExist();
      })
  );

  it.effect("adds the typed tag on Enter when no suggestion is picked", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(NoteEditorNoDeps, {
        note,
        deleting: false,
      });
      s.childEmit(Combobox, "tags", typed("Urgent"))
        .keydown(tagsBox, "Enter")
        .expectDefaultPrevented()
        .expect(removeTag("urgent"))
        .toExist()
        .expect(status)
        .toHaveText("Unsaved changes");
    })
  );

  it.effect(
    "keeps a typed tag when the list closes, and the tags when Escape asks to clear them",
    () =>
      Effect.gen(function* () {
        const s = yield* HtmlScene.make(NoteEditorNoDeps, {
          note,
          deleting: false,
        });
        s.childEmit(Combobox, "tags", typed("urgent"))
          .childEmit(
            Combobox,
            "tags",
            ComboboxEvents.RequestedInputValue({
              inputValue: "",
              reason: "input-clear",
            })
          )
          .expect(tagsBox)
          .toHaveValue("urgent")
          .expect(status)
          .toHaveText("Tag not added yet")
          .childEmit(
            Combobox,
            "tags",
            ComboboxEvents.Picked({ value: [], reason: "escape-key" })
          )
          .expect(removeTag("shopping"))
          .toExist()
          .childEmit(
            Combobox,
            "tags",
            ComboboxEvents.Picked({ value: [], reason: "chip-remove-press" })
          )
          .expect(removeTag("shopping"))
          .toBeAbsent()
          .expect(tagsBox)
          .toHaveValue("urgent");
      })
  );

  it.effect("asks before leaving changes it couldn't save", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(NoteEditorNoDeps, {
        note,
        deleting: false,
      });
      const prompt = Locator.text("Your changes aren't saved.");
      s.type(title, " ")
        .subscription(block, leaving)
        .expectExact(HtmlCommand.Focus)
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(prompt)
        .toExist()
        .expect(Locator.text("If you leave now, you'll lose them."))
        .toExist()
        .expect(HtmlLocator.role("button", { name: "Leave without saving" }))
        .toExist()
        .click(HtmlLocator.role("button", { name: "Stay" }))
        .expectExact(HtmlCommand.Focus)
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(prompt)
        .toBeAbsent()
        .expect(title)
        .toHaveValue(" ");
    })
  );

  it.effect("names the typed tag when that's all that isn't saved", () =>
    Effect.gen(function* () {
      const s = yield* HtmlScene.make(NoteEditorNoDeps, {
        note,
        deleting: false,
      });
      const prompt = HtmlLocator.role("group", {
        name: "The tag you typed hasn't been added.",
      });
      s.childEmit(Combobox, "tags", typed("urgent"))
        .expect(prompt)
        .toBeAbsent()
        .subscription(block, leaving)
        .expectExact(HtmlCommand.Focus)
        .resolve(HtmlCommand.Focus, { found: true })
        .expect(prompt)
        .toHaveText(
          "The tag you typed hasn't been added.If you leave now, you'll lose it.StayLeave without saving"
        )
        .expect(alert)
        .toBeAbsent();
    })
  );
});
