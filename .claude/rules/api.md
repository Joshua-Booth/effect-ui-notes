---
paths:
  - "src/**/api/**/*.ts"
  - "src/shared/api/**/*.ts"
  - "src/shared/db/**/*.ts"
  - "src/app/api-routes/**/*.ts"
  - "src/app/entrypoint/**/*.ts"
---

# The API and its errors

`shared/api/contract.ts` is the HttpApi contract. The server implements it, and the browser derives its client from it.

- `NoteNotFound` (404) and `NoteConflict` (409) cross the wire as the same classes. In the browser, `Notes` keeps those and turns every other failure (network, decoding, unexpected status) into `ApiUnavailable`.
- Every Command that calls `Notes` ends with `onDefect(failureMessage)` from `#shared/lib`, so a crash logs and gives the component its failure message instead of leaving it waiting forever.
- Saves carry the `version` they started from. The server refuses a stale one with `NoteConflict`, which carries its current copy.
- The API uses `HttpApiMiddleware.ProblemDetails`, so a request that fails decoding gets a 400 problem that lists each failing field. `HttpApiMiddleware.layerProblemDetails` has to be provided after the handlers, which require it. The server tests use the same layer from `api-routes`.
- After changing `src/shared/db/schema.ts`, write a migration with `pnpm db:generate`.
