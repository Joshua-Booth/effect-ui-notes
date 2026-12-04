import { Case } from "effect/ui/testing";

import { NotFoundPage } from "../not-found-page.ts";

export const NotFoundPageCases = Case.make(NotFoundPage, {
  notFound: {},
});
