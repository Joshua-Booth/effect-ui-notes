import { PgliteClient } from "@effect/sql-pglite";
import * as PgDrizzle from "drizzle-orm/effect-pglite";
import { migrate } from "drizzle-orm/effect-pglite/migrator";
import { Context, Effect, Layer } from "effect";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const makeDatabase = PgDrizzle.makeWithDefaults();

export class Database extends Context.Service<
  Database,
  Effect.Success<typeof makeDatabase>
>()("shared/Database") {
  static readonly layer = (options: { readonly dataDir?: string } = {}) =>
    Layer.effect(
      Database,
      Effect.gen(function* () {
        const db = yield* makeDatabase;
        yield* migrate(db, {
          migrationsFolder: fileURLToPath(
            new URL("./migrations", import.meta.url)
          ),
        });
        return db;
      }).pipe(Effect.orDie)
    ).pipe(
      Layer.provide(
        Layer.unwrap(
          Effect.sync(() => {
            if (options.dataDir === undefined) {
              return PgliteClient.layer();
            }
            mkdirSync(options.dataDir, { recursive: true });
            return PgliteClient.layer({ dataDir: options.dataDir });
          })
        )
      )
    );
}
