import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";
import { Story } from "effect/ui/testing";

import { ConnectionMessage as Msg } from "../connection-status.ts";
import { ConnectionStatus } from "../connection-status.ts";

const connectivity = "effect/ui/html/connectivity";
const offline = Msg.ChangedConnectivity({ online: false });
const online = Msg.ChangedConnectivity({ online: true });

describe("ConnectionStatus", () => {
  it.effect("says nothing while the browser starts online", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(ConnectionStatus, {});
      s.send(online);
      assert.strictEqual(s.model, "online");
      assert.deepStrictEqual(s.subscriptions, [connectivity]);
    })
  );

  it.effect("says it's offline, then back online for a moment", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(ConnectionStatus, {});
      s.send(offline);
      assert.strictEqual(s.model, "offline");
      s.send(online);
      assert.strictEqual(s.model, "backOnline");
      assert.deepStrictEqual(s.subscriptions, [connectivity, "back-online"]);
      s.subscription("back-online", Msg.ElapsedBackOnline());
      assert.strictEqual(s.model, "online");
      assert.deepStrictEqual(s.subscriptions, [connectivity]);
    })
  );

  it.effect("goes straight back to offline if the connection drops again", () =>
    Effect.gen(function* () {
      const s = yield* Story.make(ConnectionStatus, {});
      s.send(offline).send(online).send(offline);
      assert.strictEqual(s.model, "offline");
      assert.deepStrictEqual(s.subscriptions, [connectivity]);
      s.send(Msg.ElapsedBackOnline());
      assert.strictEqual(s.model, "offline");
    })
  );
});
