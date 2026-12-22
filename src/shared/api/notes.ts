import { Context, DateTime, Effect, Layer, Order, Schema } from "effect";
import { HttpApiClient } from "effect/http-api";

import {
  matchesSearch,
  NewNote,
  type Note,
  NoteConflict,
  NoteDraft,
  NoteDraftTag,
  NoteNotFound,
  NotesApi,
  type NotesCursor,
  type NotesPage,
  notesPage,
  noteTagsMax,
  normalizeTag,
  normalizeTags,
  type StoredTagColor,
  TagColor,
  type TaggedNotes,
  TagNotFound,
  type TagSummary,
} from "./contract.ts";
import { ApiUnavailable } from "./errors.ts";

const everyCall = (
  answer: Effect.Effect<never, ApiUnavailable>
): Notes["Service"] => ({
  list: () => answer,
  get: () => answer,
  create: () => answer,
  save: () => answer,
  setPinned: () => answer,
  delete: () => answer,
  restore: () => answer,
  listTags: () => answer,
  taggedNotes: () => answer,
  deleteTag: () => answer,
  restoreTag: () => answer,
  setTagColor: () => answer,
});

interface MemoryOptions {
  readonly colors?: Readonly<Record<string, string>>;
}

export class Notes extends Context.Service<
  Notes,
  {
    list(options?: {
      readonly tag?: string | undefined;
      readonly search?: string | undefined;
      readonly after?: NotesCursor | undefined;
    }): Effect.Effect<NotesPage, ApiUnavailable>;
    get(id: string): Effect.Effect<Note, NoteNotFound | ApiUnavailable>;
    create(
      title: string,
      tags?: ReadonlyArray<string>,
      id?: string
    ): Effect.Effect<Note, ApiUnavailable>;
    save(
      id: string,
      draft: NoteDraft
    ): Effect.Effect<Note, NoteNotFound | NoteConflict | ApiUnavailable>;
    setPinned(
      id: string,
      pinned: boolean
    ): Effect.Effect<Note, NoteNotFound | ApiUnavailable>;
    delete(id: string): Effect.Effect<void, NoteNotFound | ApiUnavailable>;
    restore(id: string): Effect.Effect<Note, NoteNotFound | ApiUnavailable>;
    listTags(): Effect.Effect<ReadonlyArray<TagSummary>, ApiUnavailable>;
    taggedNotes(name: string): Effect.Effect<TaggedNotes, ApiUnavailable>;
    deleteTag(
      name: string
    ): Effect.Effect<TaggedNotes, TagNotFound | ApiUnavailable>;
    restoreTag(
      name: string,
      ids: ReadonlyArray<string>
    ): Effect.Effect<void, ApiUnavailable>;
    setTagColor(
      name: string,
      color: string | null
    ): Effect.Effect<StoredTagColor, ApiUnavailable>;
  }
>()("shared/Notes") {
  static readonly layerHttp = Layer.effect(
    Notes,
    Effect.gen(function* () {
      const client = yield* HttpApiClient.make(NotesApi);
      return Notes.of({
        list: (query = {}) => client.notes.list({ query }).pipe(keepErrors()),
        get: (id) =>
          client.notes.get({ params: { id } }).pipe(keepErrors("NoteNotFound")),
        create: (title, tags, id) =>
          client.notes
            .create({ payload: { id, title, tags } })
            .pipe(keepErrors()),
        save: (id, draft) =>
          client.notes
            .save({ params: { id }, payload: draft })
            .pipe(keepErrors("NoteNotFound", "NoteConflict")),
        setPinned: (id, pinned) =>
          client.notes
            .setPinned({ params: { id }, payload: { pinned } })
            .pipe(keepErrors("NoteNotFound")),
        delete: (id) =>
          client.notes
            .delete({ params: { id } })
            .pipe(keepErrors("NoteNotFound")),
        restore: (id) =>
          client.notes
            .restore({ params: { id } })
            .pipe(keepErrors("NoteNotFound")),
        listTags: () => client.tags.list().pipe(keepErrors()),
        taggedNotes: (name) =>
          client.tags.notes({ params: { name } }).pipe(keepErrors()),
        deleteTag: (name) =>
          client.tags
            .delete({ params: { name } })
            .pipe(keepErrors("TagNotFound")),
        restoreTag: (name, ids) =>
          client.tags
            .restore({ params: { name }, payload: { ids } })
            .pipe(keepErrors()),
        setTagColor: (name, color) =>
          client.tags
            .setColor({ params: { name }, payload: { color } })
            .pipe(keepErrors()),
      });
    })
  );

  static readonly layerPending = Layer.succeed(Notes, everyCall(Effect.never));

  static readonly layerUnavailable = (reason = "Failed to fetch") =>
    Layer.succeed(
      Notes,
      everyCall(Effect.fail(new ApiUnavailable({ reason })))
    );

  static readonly layerMemory = (
    seed: ReadonlyArray<Note> = [],
    options: MemoryOptions = {}
  ) =>
    Layer.sync(Notes, () => {
      const notes = new Map(seed.map((note) => [note.id, note]));
      const colors = new Map<string, string | null>(
        Object.entries(options.colors ?? {})
      );
      const deleted = new Set<string>();
      const touched = new Map<string, number>();
      let created = 0;
      let writes = 0;
      const touch = (note: Note) => {
        writes += 1;
        touched.set(note.id, writes);
        notes.set(note.id, note);
        return note;
      };
      const find = (id: string) =>
        Effect.suspend(() => {
          const note = notes.get(id);
          return note === undefined || deleted.has(id)
            ? Effect.fail(new NoteNotFound({ id }))
            : Effect.succeed(note);
        });
      const all = () => Array.from(notes.values());
      const live = () => all().filter((note) => !deleted.has(note.id));
      const tagged = (tag: string) =>
        all().filter((note) => note.tags.includes(tag));
      const idsOf = (found: ReadonlyArray<Note>): TaggedNotes => ({
        ids: found.map((note) => note.id).sort(),
      });
      const retag = (note: Note, tags: ReadonlyArray<string>) =>
        Effect.map(DateTime.now, (updatedAt) =>
          touch({ ...note, tags, version: note.version + 1, updatedAt })
        );
      const newestFirst = (a: NotesCursor, b: NotesCursor) =>
        Number(b.pinned) - Number(a.pinned) ||
        DateTime.Order(b.updatedAt, a.updatedAt) ||
        (touched.get(b.id) ?? 0) - (touched.get(a.id) ?? 0) ||
        Order.String(a.id, b.id);
      return Notes.of({
        list: ({ tag, search = "", after } = {}) =>
          Effect.sync(() =>
            notesPage(
              live()
                .filter(
                  (note) =>
                    (tag === undefined ||
                      note.tags.includes(normalizeTag(tag))) &&
                    matchesSearch(note, search) &&
                    (after === undefined || newestFirst(after, note) < 0)
                )
                .sort(newestFirst)
            )
          ),
        get: find,
        create: (title, tags = [], id) =>
          Effect.gen(function* () {
            yield* refuseInvalid(NewNote, { id, title, tags });
            const existing = id === undefined ? undefined : notes.get(id);
            if (existing !== undefined) {
              deleted.delete(existing.id);
              return existing;
            }
            created += 1;
            return touch({
              id: id ?? `note-${created}`,
              title,
              body: "",
              tags: normalizeTags(tags),
              pinned: false,
              version: 1,
              updatedAt: yield* DateTime.now,
            });
          }),
        save: (id, draft) =>
          Effect.gen(function* () {
            yield* refuseInvalid(NoteDraft, draft);
            const current = yield* find(id);
            if (current.version !== draft.version) {
              return yield* new NoteConflict({ current });
            }
            return touch({
              ...current,
              title: draft.title,
              body: draft.body,
              tags: normalizeTags(draft.tags),
              version: current.version + 1,
              updatedAt: yield* DateTime.now,
            });
          }),
        setPinned: (id, pinned) =>
          Effect.map(find(id), (current) => {
            const note: Note = { ...current, pinned };
            notes.set(id, note);
            return note;
          }),
        delete: (id) =>
          Effect.map(find(id), () => {
            deleted.add(id);
          }),
        restore: (id) =>
          Effect.suspend(() => {
            deleted.delete(id);
            return find(id);
          }),
        listTags: () =>
          Effect.sync(() => {
            const counts = new Map<string, number>();
            for (const note of live()) {
              for (const tag of note.tags) {
                counts.set(tag, (counts.get(tag) ?? 0) + 1);
              }
            }
            return Array.from(counts, ([name, count]) => ({
              name,
              count,
              color: colors.get(name) ?? null,
            })).sort((a, b) => (a.name < b.name ? -1 : 1));
          }),
        taggedNotes: (name) =>
          Effect.sync(() => idsOf(tagged(normalizeTag(name)))),
        deleteTag: (name) =>
          Effect.gen(function* () {
            const tag = normalizeTag(name);
            const found = tagged(tag);
            if (found.length === 0) {
              return yield* new TagNotFound({ tag });
            }
            for (const note of found) {
              yield* retag(
                note,
                note.tags.filter((other) => other !== tag)
              );
            }
            return idsOf(found);
          }),
        restoreTag: (name, ids) =>
          Effect.gen(function* () {
            const tag = normalizeTag(name);
            const takers = all().filter(
              (note) =>
                ids.includes(note.id) &&
                !note.tags.includes(tag) &&
                note.tags.length < noteTagsMax
            );
            for (const note of takers) {
              yield* retag(note, normalizeTags([...note.tags, tag]));
            }
          }),
        setTagColor: (name, color) =>
          Effect.gen(function* () {
            yield* refuseInvalid(NoteDraftTag, name);
            const tag = normalizeTag(name);
            const stored =
              color === null ? null : yield* decodeOrRefuse(TagColor, color);
            colors.set(tag, stored);
            return { name: tag, color: stored };
          }),
      });
    });
}

const refuseInvalid = <T, E>(schema: Schema.Codec<T, E>, value: T) =>
  Schema.encodeEffect(schema)(value).pipe(
    Effect.mapError((error) => new ApiUnavailable({ reason: error.message }))
  );

const decodeOrRefuse = <T, E>(schema: Schema.Codec<T, E>, value: E) =>
  Schema.decodeEffect(schema)(value).pipe(
    Effect.mapError((error) => new ApiUnavailable({ reason: error.message }))
  );

// Past this, a request that hasn't answered counts as unreachable, so a stalled
// connection ends in the usual "couldn't reach the server" state instead of
// spinning forever. The dev server's added delay stays under a second.
const requestTimeout = "15 seconds";

const keepErrors =
  <const Tags extends ReadonlyArray<string>>(...tags: Tags) =>
  <A, E extends { readonly _tag: string }, R>(
    self: Effect.Effect<A, E, R>
  ): Effect.Effect<
    A,
    Extract<E, { readonly _tag: Tags[number] }> | ApiUnavailable,
    R
  > =>
    Effect.mapError(Effect.timeout(self, requestTimeout), (error) =>
      tags.includes(error._tag)
        ? (error as Extract<E, { readonly _tag: Tags[number] }>)
        : new ApiUnavailable({
            reason: "message" in error ? String(error.message) : error._tag,
          })
    );
