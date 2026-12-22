import { Schema } from "effect";

export const SetDeletedOutcome = Schema.Literals(["done", "failed", "gone"]);
export type SetDeletedOutcome = typeof SetDeletedOutcome.Type;
