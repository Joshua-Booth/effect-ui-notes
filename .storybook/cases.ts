import type { BrowserHost } from "effect/ui/html";
import type { Case } from "effect/ui/testing";

import { Effect, Exit, Scope } from "effect";
import { BrowserCase } from "effect/ui/html/testing";

type MountableCase = Case.Case<Case.AnyComponent, never> & {
  readonly component: BrowserHost.HtmlRoot<any>;
};

const open = new Set<Scope.Closeable>();
let mounted: Promise<unknown> = Promise.resolve();

export const fromCase = (c: MountableCase) => ({
  render: () => {
    const container = document.createElement("div");
    const scope = Scope.makeUnsafe();
    open.add(scope);
    mounted = Effect.runPromise(
      BrowserCase.mount(c, container).pipe(Scope.provide(scope))
    );
    return container;
  },
  play: async () => {
    await mounted;
  },
});

export const closeMountedCases = async () => {
  const scopes = [...open];
  open.clear();
  await Promise.all(
    scopes.map((scope) => Effect.runPromise(Scope.close(scope, Exit.void)))
  );
};
