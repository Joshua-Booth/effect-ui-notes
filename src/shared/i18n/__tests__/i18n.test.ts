import { afterEach, describe, expect, it } from "vitest";

import { defineNamespace } from "../define-namespace.ts";
import { i18n } from "../i18n.ts";
import { pseudoLocalize } from "../pseudo.ts";

declare module "i18next" {
  interface ResourceNamespaceMap {
    "test/i18n": {
      greeting: "Hello {{name}}";
      alphabet: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
      notes_one: "{{count, number}} note";
      notes_other: "{{count, number}} notes";
    };
  }
}

const t = defineNamespace("test/i18n", {
  greeting: "Hello {{name}}",
  alphabet: "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ",
  notes_one: "{{count, number}} note",
  notes_other: "{{count, number}} notes",
});

afterEach(async () => {
  await i18n.changeLanguage("en");
});

describe("i18n", () => {
  it("interpolates without HTML escaping, since views escape text", () => {
    expect(t("greeting", { name: "<Ana & Bo>" })).toBe("Hello <Ana & Bo>");
  });
  it("picks the plural form from the count", () => {
    expect(t("notes", { count: 1 })).toBe("1 note");
    expect(t("notes", { count: 3 })).toBe("3 notes");
  });
  it("writes a count the way the language groups digits", () => {
    expect(t("notes", { count: 1200 })).toBe("1,200 notes");
  });
  it("accents and lengthens the copy in the pseudo-locale, not the values put into it", async () => {
    await i18n.changeLanguage("en-XA");
    expect(t("greeting", { name: "Ana" })).toBe("[Ħḗḗŀŀǿǿ Ana]");
    expect(t("notes", { count: 3 })).toBe("[3 ƞǿǿŧḗḗş]");
    expect(t("notes", { count: 1200 })).toBe("[1,200 ƞǿǿŧḗḗş]");
  });
  it("accents every letter, so no plain English slips through", async () => {
    await i18n.changeLanguage("en-XA");
    const alphabet = t("alphabet");
    expect(alphabet).toMatch(/^\[.{52,}\]$/);
    expect(alphabet).not.toMatch(/[a-z]/i);
  });
});

describe("pseudoLocalize", () => {
  it("leaves placeholders and their formats alone", () => {
    expect(pseudoLocalize("Edited {{when, datetime(dateStyle: medium)}}")).toBe(
      "[ḖḖḓīŧḗḗḓ {{when, datetime(dateStyle: medium)}}]"
    );
  });
});
