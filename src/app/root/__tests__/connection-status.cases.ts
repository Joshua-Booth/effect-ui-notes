import { Case } from "effect/ui/testing";

import { ConnectionStatus } from "../connection-status.ts";

export const ConnectionStatusCases = Case.make(ConnectionStatus, {
  online: {},
  offline: { model: "offline" as const },
  backOnline: { model: "backOnline" as const },
});
