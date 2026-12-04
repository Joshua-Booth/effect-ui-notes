import { Layer } from "effect";
import { HttpApiBuilder, HttpApiMiddleware } from "effect/http-api";

import { NotesApi } from "#shared/api";

import { NotesHandlers } from "./notes.server.ts";
import { TagsHandlers } from "./tags.server.ts";

export const ProblemDetails = HttpApiMiddleware.layerProblemDetails({
  includeDetails: true,
});

export const ApiRoutes = HttpApiBuilder.layer(NotesApi).pipe(
  Layer.provide([NotesHandlers, TagsHandlers]),
  Layer.provide(ProblemDetails)
);
