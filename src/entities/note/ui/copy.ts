import { defineNamespace } from "#shared/i18n";

export const en = {
  titleEmpty: "Give the note a title.",
  titleTooLong: "Keep the title to {{max}} characters or fewer.",
  noText: "No text yet",
  editedNow: "Edited just now",
  editedMinute: "Edited {{amount, relativetime(range: minute; numeric: auto)}}",
  editedHour: "Edited {{amount, relativetime(range: hour; numeric: auto)}}",
  editedDay: "Edited {{amount, relativetime(range: day; numeric: auto)}}",
  editedThisYear: "Edited {{when, datetime(day: numeric; month: short)}}",
  editedDate: "Edited {{when, datetime(dateStyle: medium)}}",
  editedExact: "{{when, datetime(dateStyle: full; timeStyle: short)}}",
  justNow: "Just now",
  shortMinute:
    "{{amount, relativetime(range: minute; numeric: auto; style: narrow)}}",
  shortHour:
    "{{amount, relativetime(range: hour; numeric: auto; style: narrow)}}",
  shortDay:
    "{{amount, relativetime(range: day; numeric: auto; style: narrow)}}",
  shortThisYear: "{{when, datetime(day: numeric; month: short)}}",
  shortDate: "{{when, datetime(day: numeric; month: short; year: numeric)}}",
} as const;

declare module "i18next" {
  interface ResourceNamespaceMap {
    "entities/note": typeof en;
  }
}

export const t = defineNamespace("entities/note", en);
