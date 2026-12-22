import { Schema } from "effect";
import { Route, Router } from "effect/ui";

export const AppRoute = Route.union({
  Index: Route.make("/", {
    search: {
      tag: Schema.optional(Schema.String),
      q: Schema.optional(Schema.String),
    },
  }),
  Note: Route.make("/notes/:id", {
    params: { id: Schema.String },
    search: { tag: Schema.optional(Schema.String) },
  }),
  NotFound: Route.make("/*"),
});
export type AppRoute = typeof AppRoute.Type;

export const AppNavigation = Router.navigable(AppRoute);
