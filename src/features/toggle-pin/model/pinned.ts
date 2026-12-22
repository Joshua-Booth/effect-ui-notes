import { DateTime } from "effect";

import type { NoteSummary } from "#shared/api";

import { type PendingPins, shownPinned } from "./pin-request.ts";

const serverOrder = (a: NoteSummary, b: NoteSummary) =>
  Number(b.pinned) - Number(a.pinned) ||
  DateTime.Order(b.updatedAt, a.updatedAt) ||
  (a.id < b.id ? -1 : Number(a.id > b.id));

export const withPendingPins = (
  notes: ReadonlyArray<NoteSummary>,
  pins: PendingPins
): ReadonlyArray<NoteSummary> =>
  pins.length === 0
    ? notes
    : notes
        .map((note) => ({ ...note, pinned: shownPinned(pins, note) }))
        .sort(serverOrder);
