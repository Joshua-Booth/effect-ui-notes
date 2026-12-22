import { DateTime, Layer, Predicate } from "effect";
import { AtomRegistry } from "effect/reactivity";
import { type MessageLog, Router } from "effect/ui";

import { type Note, type Notes, summarize } from "#shared/api";
import { AppRoute } from "#shared/routes";

export const makeNote = (
  note: Pick<Note, "id" | "title"> & Partial<Note>
): Note => ({
  body: "",
  tags: [],
  pinned: false,
  version: 1,
  updatedAt: DateTime.makeUnsafe("2026-12-01T09:00:00Z"),
  ...note,
});

// Newest first: "Note 0", "Note 1" and so on, a minute apart.
export const manyNotes = (count: number): ReadonlyArray<Note> =>
  Array.from({ length: count }, (_, index) =>
    makeNote({
      id: `note-${index}`,
      title: `Note ${index}`,
      updatedAt: DateTime.makeUnsafe("2026-12-01T09:00:00Z").pipe(
        DateTime.subtract({ minutes: index })
      ),
    })
  );

export const makeSummary = (note: Parameters<typeof makeNote>[0]) =>
  summarize(makeNote(note));

export const sampleNotes: ReadonlyArray<Note> = [
  makeNote({
    id: "groceries",
    title: "Groceries",
    body: "Milk, eggs, bread",
    tags: ["shopping"],
    pinned: true,
  }),
  makeNote({
    id: "trip",
    title: "Trip to Wellington",
    body: "Book the ferry, then find somewhere to stay near Oriental Bay.",
    tags: ["summer", "travel"],
    updatedAt: DateTime.makeUnsafe("2026-11-28T18:30:00Z"),
  }),
  makeNote({
    id: "garden",
    title:
      "Garden plans for spring, including the raised beds, the compost bay and where the lemon tree goes",
    body: "Start with the beds by the fence. They get the most sun in the morning, and the soil there drains well after rain.",
    tags: ["home"],
    updatedAt: DateTime.makeUnsafe("2026-11-20T08:15:00Z"),
  }),
  makeNote({
    id: "reading",
    title: "Reading list",
    updatedAt: DateTime.makeUnsafe("2026-11-02T21:00:00Z"),
  }),
];

export const searchableNotes: ReadonlyArray<Note> = [
  makeNote({ id: "a", title: "Pumpkin soup", body: "Roast the Kūmara first." }),
  makeNote({ id: "b", title: "Sunday ROAST", tags: ["cooking"] }),
  makeNote({ id: "c", title: "50% off_today", body: "Ends\nSunday" }),
];

// The titles each search finds, whichever server runs it.
export const searches: Readonly<Record<string, ReadonlyArray<string>>> = {
  soup: ["Pumpkin soup"],
  "  SOUP ": ["Pumpkin soup"],
  kumara: ["Pumpkin soup"],
  "kūmara soup": ["Pumpkin soup"],
  roast: ["Pumpkin soup", "Sunday ROAST"],
  "roast sunday": ["Sunday ROAST"],
  cook: ["Sunday ROAST"],
  "sunday 50": ["50% off_today"],
  "%": ["50% off_today"],
  _: ["50% off_today"],
  "soup zebra": [],
  " ": ["50% off_today", "Pumpkin soup", "Sunday ROAST"],
};

export const worstCaseNote = makeNote({
  id: "worst-case",
  title:
    "Planning day Supercalifragilisticexpialidocious-unbreakable-reference-code and everything we agreed on afterwards",
  body: "Agenda-item-one-two-three-four-five-six-seven-eight-nine-ten-eleven-twelve, then a long paragraph that keeps going well past the width of any screen so the excerpt has to stop somewhere sensible.",
  tags: Array.from(
    { length: 10 },
    (_, i) => `a really long tag name number ${String(i).padStart(2, "0")}`
  ),
});

export const atUrl = <E, R>(url: string, notes: Layer.Layer<Notes, E, R>) =>
  Layer.mergeAll(
    Router.memory({ routes: AppRoute, url }),
    AtomRegistry.layer,
    notes
  );

export const transitionsFor = (
  log: ReadonlyArray<MessageLog.Entry>,
  tag: string
) =>
  log.flatMap((entry) =>
    entry._tag === "Update" && Predicate.isTagged(entry.message, tag)
      ? [entry.viewTransition]
      : []
  );
