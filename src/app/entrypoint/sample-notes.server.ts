import { sql } from "drizzle-orm";
import { DateTime, Duration, Effect } from "effect";

import { Database } from "#shared/db";

interface SampleNote {
  readonly title: string;
  readonly body: string;
  readonly tags: ReadonlyArray<string>;
  readonly age: Duration.Input;
  readonly pinned?: boolean;
}

const sampleNotes: ReadonlyArray<SampleNote> = [
  {
    title: "Groceries for the week",
    body: "Milk, eggs, sourdough\nKūmara x4\nFeijoas if they're in season\nCoffee beans",
    tags: ["shopping"],
    age: "12 minutes",
  },
  {
    title: "Dentist on Thursday at 3:30",
    body: "Bring the insurance card. Ask about the night guard.",
    tags: ["health"],
    age: "45 minutes",
    pinned: true,
  },
  {
    title: "Book club picks",
    body: "Ideas for March: something short, something funny, and one non-fiction.",
    tags: ["reading"],
    age: "3 hours",
  },
  {
    title: "Running plan",
    body: "Mon easy 5k, Wed intervals, Sat long run. Add about 10% a week.",
    tags: ["health"],
    age: "8 hours",
  },
  {
    title: "Wellington trip",
    body: "Ferry booked for the 14th. Te Papa on Saturday morning, Cuba St for dinner. Pack a proper jacket.",
    tags: ["travel"],
    age: "1 day",
    pinned: true,
  },
  {
    title: "Weekend jobs",
    body: "Mow the lawn\nFix the gate latch\nRecycling out on Sunday night",
    tags: ["home"],
    age: "2 days",
  },
  {
    title: "Gift ideas for Mum",
    body: "She mentioned a new garden kneeler, and that bakery in Petone.",
    tags: ["family", "shopping"],
    age: "5 days",
  },
  {
    title: "Lemon and herb chicken",
    body: "Marinate for an hour: lemon, garlic, thyme, olive oil. Roast at 200°C for 40 minutes, then rest for 10.",
    tags: ["cooking"],
    age: "12 days",
  },
  {
    title: "Kitchen quote",
    body: "Builder can start in April. The quote is good for 30 days. Decide on the benchtop by Friday.",
    tags: ["home"],
    age: "3 weeks",
  },
  {
    title: "Podcasts to catch up on",
    body: "",
    tags: [],
    age: "6 weeks",
  },
  {
    title: "Car rego and WOF",
    body: "Rego runs out at the end of May. WOF is booked for the 2nd.",
    tags: ["car"],
    age: "56 weeks",
  },
];

const textArray = (values: ReadonlyArray<string>) =>
  values.length === 0
    ? sql`'{}'::text[]`
    : sql`ARRAY[${sql.join(
        values.map((value) => sql`${value}`),
        sql`, `
      )}]::text[]`;

export const addSampleNotesIfEmpty = Effect.gen(function* () {
  const db = yield* Database;
  const [row] = yield* db.execute<{ count: number }>(
    sql`select count(*)::int as count from notes`,
    "objects"
  );
  if ((row?.count ?? 0) > 0) return;

  const now = yield* DateTime.now;
  for (const note of sampleNotes) {
    const updatedAt = DateTime.formatIso(
      DateTime.subtractDuration(now, note.age)
    );
    yield* db.execute(
      sql`insert into notes (id, title, body, tags, pinned, updated_at)
        values (${crypto.randomUUID()}, ${note.title}, ${note.body}, ${textArray(note.tags)}, ${note.pinned ?? false}, ${updatedAt}::timestamptz)`
    );
  }
  yield* Effect.log(`Added ${sampleNotes.length} sample notes.`);
}).pipe(Effect.orDie);
