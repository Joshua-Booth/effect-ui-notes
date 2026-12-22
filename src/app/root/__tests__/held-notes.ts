import { Context, Deferred, Effect, Layer } from "effect";

import { ApiUnavailable, type Note, Notes } from "#shared/api";

type Service = Notes["Service"];
type Method = keyof Service;

export interface HeldCall {
  readonly method: Method;
  readonly args: ReadonlyArray<unknown>;
  readonly gate: Deferred.Deferred<void, ApiUnavailable>;
}

export class Held extends Context.Service<
  Held,
  {
    readonly server: Service;
    readonly holdRequests: (...methods: ReadonlyArray<Method>) => void;
    readonly holdResponses: (...methods: ReadonlyArray<Method>) => void;
    readonly letThrough: (...methods: ReadonlyArray<Method>) => void;
    readonly waiting: (method: Method) => ReadonlyArray<HeldCall>;
    readonly release: (call: HeldCall) => Effect.Effect<void>;
    readonly fail: (call: HeldCall) => Effect.Effect<void>;
  }
>()("app/root/__tests__/Held") {}

type Hold = "request" | "response";

const makeHeld = Effect.gen(function* () {
  const server = yield* Notes;
  const holding = new Map<Method, Hold>();
  const calls: Array<HeldCall> = [];

  const park = (method: Method, args: ReadonlyArray<unknown>) =>
    Effect.flatMap(Deferred.make<void, ApiUnavailable>(), (gate) => {
      calls.push({ method, args, gate });
      return Deferred.await(gate).pipe(
        Effect.onInterrupt(() => Deferred.interrupt(gate))
      );
    });

  const gated = <A, E>(
    method: Method,
    args: ReadonlyArray<unknown>,
    answer: () => Effect.Effect<A, E>
  ): Effect.Effect<A, E | ApiUnavailable> =>
    Effect.suspend(() => {
      switch (holding.get(method)) {
        case "request":
          return Effect.andThen(park(method, args), Effect.suspend(answer));
        case "response":
          return Effect.tap(answer(), () => park(method, args));
        case undefined:
          return answer();
      }
    });

  const notes = Notes.of({
    list: (options) => gated("list", [options], () => server.list(options)),
    get: (id) => gated("get", [id], () => server.get(id)),
    create: (title, tags, id) =>
      gated("create", [title, tags, id], () => server.create(title, tags, id)),
    save: (id, draft) =>
      gated("save", [id, draft], () => server.save(id, draft)),
    setPinned: (id, pinned) =>
      gated("setPinned", [id, pinned], () => server.setPinned(id, pinned)),
    delete: (id) => gated("delete", [id], () => server.delete(id)),
    restore: (id) => gated("restore", [id], () => server.restore(id)),
    listTags: () => gated("listTags", [], () => server.listTags()),
    taggedNotes: (name) =>
      gated("taggedNotes", [name], () => server.taggedNotes(name)),
    deleteTag: (name) =>
      gated("deleteTag", [name], () => server.deleteTag(name)),
    restoreTag: (name, ids) =>
      gated("restoreTag", [name, ids], () => server.restoreTag(name, ids)),
    setTagColor: (name, color) =>
      gated("setTagColor", [name, color], () =>
        server.setTagColor(name, color)
      ),
  });

  const holdAll = (hold: Hold, methods: ReadonlyArray<Method>) => {
    for (const method of methods) holding.set(method, hold);
  };

  return Context.make(Notes, notes).pipe(
    Context.add(
      Held,
      Held.of({
        server,
        holdRequests: (...methods) => holdAll("request", methods),
        holdResponses: (...methods) => holdAll("response", methods),
        letThrough: (...methods) => {
          for (const method of methods) holding.delete(method);
        },
        waiting: (method) =>
          calls.filter(
            (call) =>
              call.method === method && !Deferred.isDoneUnsafe(call.gate)
          ),
        release: (call) =>
          Effect.asVoid(Deferred.succeed(call.gate, undefined)),
        fail: (call) =>
          Effect.asVoid(
            Deferred.fail(call.gate, new ApiUnavailable({ reason: "held" }))
          ),
      })
    )
  );
});

export const heldNotes = (seed: ReadonlyArray<Note>) =>
  Layer.effectContext(makeHeld).pipe(Layer.provide(Notes.layerMemory(seed)));
