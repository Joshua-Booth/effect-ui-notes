import {
  and,
  arrayContains,
  asc,
  desc,
  eq,
  gt,
  inArray,
  isNull,
  not,
  or,
  sql,
} from "drizzle-orm";
import { Context, DateTime, Effect, Layer } from "effect";

import {
  type Note,
  NoteConflict,
  type NoteDraft,
  NoteNotFound,
  type NotesCursor,
  type NotesPage,
  normalizeTag,
  normalizeTags,
  notesPage,
  notesPageSize,
  noteTagsMax,
  searchWords,
  type StoredTagColor,
  type TaggedNotes,
  TagNotFound,
  type TagSummary,
} from "../api/contract.ts";
import { Database } from "./database.server.ts";
import { type NoteRow, notes, tagColors } from "./schema.ts";

export class NotesRepo extends Context.Service<
  NotesRepo,
  {
    list(options?: {
      readonly tag?: string | undefined;
      readonly search?: string | undefined;
      readonly after?: NotesCursor | undefined;
    }): Effect.Effect<NotesPage>;
    get(id: string): Effect.Effect<Note, NoteNotFound>;
    create(
      title: string,
      tags?: ReadonlyArray<string>,
      id?: string
    ): Effect.Effect<Note>;
    save(
      id: string,
      draft: NoteDraft
    ): Effect.Effect<Note, NoteNotFound | NoteConflict>;
    setPinned(id: string, pinned: boolean): Effect.Effect<Note, NoteNotFound>;
    delete(id: string): Effect.Effect<void, NoteNotFound>;
    restore(id: string): Effect.Effect<Note, NoteNotFound>;
    readonly listTags: Effect.Effect<ReadonlyArray<TagSummary>>;
    taggedNotes(name: string): Effect.Effect<TaggedNotes>;
    deleteTag(name: string): Effect.Effect<TaggedNotes, TagNotFound>;
    restoreTag(name: string, ids: ReadonlyArray<string>): Effect.Effect<void>;
    setTagColor(
      name: string,
      color: string | null
    ): Effect.Effect<StoredTagColor>;
  }
>()("shared/NotesRepo") {
  static readonly layer = Layer.effect(
    NotesRepo,
    Effect.gen(function* () {
      const db = yield* Database;

      const get = Effect.fnUntraced(function* (id: string) {
        const [row] = yield* db
          .select()
          .from(notes)
          .where(and(eq(notes.id, id), live))
          .pipe(Effect.orDie);
        if (row === undefined) {
          return yield* new NoteNotFound({ id });
        }
        return toNote(row);
      });

      const tagRows = db
        .select({ name: sql<string>`unnest(${notes.tags})`.as("name") })
        .from(notes)
        .where(live)
        .as("tag_rows");

      return NotesRepo.of({
        list: ({ tag, search = "", after } = {}) =>
          db
            .select()
            .from(notes)
            .where(
              and(
                live,
                tag === undefined ? undefined : hasTag(tag),
                ...searchWords(search).map(hasWord),
                after === undefined ? undefined : isAfter(after)
              )
            )
            .orderBy(desc(notes.pinned), desc(editedAt), asc(notes.id))
            .limit(notesPageSize + 1)
            .pipe(
              Effect.map((rows) => notesPage(rows.map(toNote))),
              Effect.orDie
            ),
        get,
        // A create sent again with the same id gives back the note the first
        // one made, so a lost answer can't leave two notes.
        create: Effect.fnUntraced(function* (
          title: string,
          tags: ReadonlyArray<string> = [],
          id: string = crypto.randomUUID()
        ) {
          const now = DateTime.toDateUtc(yield* DateTime.now);
          const [row] = yield* db
            .insert(notes)
            .values({
              id,
              title,
              tags: [...normalizeTags(tags)],
              updatedAt: now,
            })
            .onConflictDoUpdate({ target: notes.id, set: { deletedAt: null } })
            .returning()
            .pipe(Effect.orDie);
          return toNote(row!);
        }),
        save: Effect.fnUntraced(function* (id: string, draft: NoteDraft) {
          const now = DateTime.toDateUtc(yield* DateTime.now);
          // The update and the read that explains a miss share a transaction,
          // so an Undo landing between them can't make a note look current at
          // the draft's own version.
          return yield* db
            .transaction((tx) => saveWithin(tx, id, draft, now))
            .pipe(Effect.catchTag("SqlError", Effect.die));
        }),
        setPinned: Effect.fnUntraced(function* (id: string, pinned: boolean) {
          const [row] = yield* db
            .update(notes)
            .set({ pinned })
            .where(and(eq(notes.id, id), live))
            .returning()
            .pipe(Effect.orDie);
          if (row === undefined) {
            return yield* new NoteNotFound({ id });
          }
          return toNote(row);
        }),
        delete: Effect.fnUntraced(function* (id: string) {
          const now = DateTime.toDateUtc(yield* DateTime.now);
          const rows = yield* db
            .update(notes)
            .set({ deletedAt: now })
            .where(and(eq(notes.id, id), live))
            .returning({ id: notes.id })
            .pipe(Effect.orDie);
          if (rows.length === 0) {
            return yield* new NoteNotFound({ id });
          }
        }),
        restore: Effect.fnUntraced(function* (id: string) {
          const [row] = yield* db
            .update(notes)
            .set({ deletedAt: null })
            .where(eq(notes.id, id))
            .returning()
            .pipe(Effect.orDie);
          if (row === undefined) {
            return yield* new NoteNotFound({ id });
          }
          return toNote(row);
        }),
        listTags: db
          .select({
            name: tagRows.name,
            count: sql<number>`count(*)::int`,
            color: tagColors.color,
          })
          .from(tagRows)
          .leftJoin(tagColors, eq(tagColors.name, tagRows.name))
          .groupBy(tagRows.name, tagColors.color)
          .orderBy(sql`${tagRows.name} collate "C"`)
          .pipe(Effect.orDie),
        taggedNotes: (name) =>
          db
            .select({ id: notes.id })
            .from(notes)
            .where(hasTag(name))
            .pipe(Effect.map(sortedIds), Effect.orDie),
        // Deleted notes lose the tag and get it back too, so undoing a note's
        // delete and a tag's delete works in either order.
        deleteTag: Effect.fnUntraced(function* (name: string) {
          const tag = normalizeTag(name);
          const now = DateTime.toDateUtc(yield* DateTime.now);
          const rows = yield* db
            .update(notes)
            .set({
              tags: sql`array_remove(${notes.tags}, ${tag})`,
              version: sql`${notes.version} + 1`,
              updatedAt: now,
            })
            .where(arrayContains(notes.tags, [tag]))
            .returning({ id: notes.id })
            .pipe(Effect.orDie);
          if (rows.length === 0) {
            return yield* new TagNotFound({ tag });
          }
          return sortedIds(rows);
        }),
        restoreTag: Effect.fnUntraced(function* (
          name: string,
          ids: ReadonlyArray<string>
        ) {
          const tag = normalizeTag(name);
          const now = DateTime.toDateUtc(yield* DateTime.now);
          yield* db.transaction((tx) =>
            tx
              .select({ id: notes.id, tags: notes.tags })
              .from(notes)
              .where(
                and(
                  inArray(notes.id, [...ids]),
                  not(arrayContains(notes.tags, [tag])),
                  sql`cardinality(${notes.tags}) < ${noteTagsMax}`
                )
              )
              .for("update")
              .pipe(Effect.flatMap(Effect.forEach(addTag(tx, tag, now))))
          );
        }, Effect.orDie),
        setTagColor: (name, color) =>
          db
            .insert(tagColors)
            .values({ name: normalizeTag(name), color })
            .onConflictDoUpdate({ target: tagColors.name, set: { color } })
            .returning()
            .pipe(
              Effect.map(([row]) => ({ name: row!.name, color: row!.color })),
              Effect.orDie
            ),
      });
    })
  );
}

const live = isNull(notes.deletedAt);

const hasTag = (tag: string) => arrayContains(notes.tags, [normalizeTag(tag)]);

// The same text as `matchesSearch` looks in.
const searchedText = sql`lower(regexp_replace(
  normalize(
    concat_ws(' ', ${notes.title}, ${notes.body}, array_to_string(${notes.tags}, ' ')),
    NFKD
  ),
  '[\u0300-\u036f]', '', 'g'
))`;

const hasWord = (word: string) => sql`strpos(${searchedText}, ${word}) > 0`;

// A cursor holds whole milliseconds, so the list is sorted by them too.
const editedAt = sql`date_trunc('milliseconds', ${notes.updatedAt})`;

const isAfter = ({ pinned, updatedAt, id }: NotesCursor) => {
  const row = sql`(${notes.pinned}, ${editedAt})`;
  const cursor = sql`(${pinned}::boolean, ${DateTime.formatIso(updatedAt)}::timestamptz)`;
  return or(
    sql`${row} < ${cursor}`,
    and(sql`${row} = ${cursor}`, gt(notes.id, id))
  );
};

type Transaction = Parameters<
  Parameters<Database["Service"]["transaction"]>[0]
>[0];

const saveWithin = Effect.fnUntraced(function* (
  tx: Transaction,
  id: string,
  draft: NoteDraft,
  now: Date
) {
  const [row] = yield* tx
    .update(notes)
    .set({
      title: draft.title,
      body: draft.body,
      tags: [...normalizeTags(draft.tags)],
      version: sql`${notes.version} + 1`,
      updatedAt: now,
    })
    .where(and(eq(notes.id, id), eq(notes.version, draft.version), live))
    .returning()
    .pipe(Effect.orDie);
  if (row !== undefined) {
    return toNote(row);
  }
  const [current] = yield* tx
    .select()
    .from(notes)
    .where(and(eq(notes.id, id), live))
    .pipe(Effect.orDie);
  if (current === undefined) {
    return yield* new NoteNotFound({ id });
  }
  return yield* new NoteConflict({ current: toNote(current) });
});

const addTag =
  (tx: Transaction, tag: string, now: Date) =>
  (row: Pick<NoteRow, "id" | "tags">) =>
    tx
      .update(notes)
      .set({
        tags: [...normalizeTags([...row.tags, tag])],
        version: sql`${notes.version} + 1`,
        updatedAt: now,
      })
      .where(eq(notes.id, row.id));

const sortedIds = (rows: ReadonlyArray<Pick<NoteRow, "id">>): TaggedNotes => ({
  ids: rows.map((row) => row.id).sort(),
});

const toNote = (row: NoteRow): Note => ({
  id: row.id,
  title: row.title,
  body: row.body,
  tags: row.tags,
  pinned: row.pinned,
  version: row.version,
  updatedAt: DateTime.fromDateUnsafe(row.updatedAt),
});
