import { DateTime } from "effect";

export type Elapsed =
  | { readonly unit: "now" }
  | { readonly unit: "minute" | "hour" | "day"; readonly amount: number }
  | { readonly unit: "date"; readonly thisYear: boolean };

const minutesPerHour = 60;
const minutesPerDay = 24 * minutesPerHour;
const minutesPerWeek = 7 * minutesPerDay;

const localYear = (when: DateTime.DateTime) =>
  DateTime.getPart(DateTime.setZone(when, DateTime.zoneMakeLocal()), "year");

export const elapsed = (
  when: DateTime.DateTime,
  now: DateTime.DateTime
): Elapsed => {
  const minutes = Math.floor(
    (DateTime.toEpochMillis(now) - DateTime.toEpochMillis(when)) / 60_000
  );

  if (minutes < 1) return { unit: "now" };
  if (minutes < minutesPerHour) return { unit: "minute", amount: minutes };
  if (minutes < minutesPerDay) {
    return { unit: "hour", amount: Math.floor(minutes / minutesPerHour) };
  }
  if (minutes < minutesPerWeek) {
    return { unit: "day", amount: Math.floor(minutes / minutesPerDay) };
  }

  return { unit: "date", thisYear: localYear(when) === localYear(now) };
};
