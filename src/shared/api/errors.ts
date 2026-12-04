import { Schema } from "effect";

export class ApiUnavailable extends Schema.TaggedError<ApiUnavailable>()(
  "ApiUnavailable",
  {
    reason: Schema.String,
  }
) {}
