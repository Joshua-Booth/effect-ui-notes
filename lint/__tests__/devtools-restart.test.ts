import type { AddressInfo } from "node:net";

import { createServer as createNetServer } from "node:net";
import { createLogger, createServer, type Logger } from "vite";
import { afterEach, expect, it } from "vitest";

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const probe = createNetServer()
      .once("error", reject)
      .listen(0, "127.0.0.1", () => {
        const { port } = probe.address() as AddressInfo;
        probe.close(() => resolve(port));
      });
  });

const recorder = () => {
  const lines: Array<string> = [];
  const silent = createLogger("silent");
  const logger: Logger = {
    ...silent,
    info: (line) => lines.push(line),
    warn: (line) => lines.push(line),
  };
  // Each line says the DevTools server started or couldn't.
  const starts = () =>
    lines.filter((line) => /Effect UI DevTools(:| could not start)/.test(line));
  return { logger, starts };
};

const vitest = process.env["VITEST"];
afterEach(() => {
  process.env["VITEST"] = vitest;
  delete process.env["DEVTOOLS_PORT"];
});

// Vite builds the new server before it closes the old one, so without care
// the new DevTools server finds its port taken and the MCP server is gone
// until `pnpm dev` restarts.
it(
  "keeps the DevTools server through a Vite restart",
  { timeout: 30_000 },
  async () => {
    const port = await freePort();
    process.env["DEVTOOLS_PORT"] = String(port);
    // The plugin stays out of Vitest's own servers.
    delete process.env["VITEST"];
    const { logger, starts } = recorder();
    const server = await createServer({
      configFile: new URL("../../vite.config.ts", import.meta.url).pathname,
      customLogger: logger,
      server: { port: 0, watch: null },
    });
    try {
      await server.listen();
      await expect.poll(() => starts().length, { timeout: 10_000 }).toBe(1);
      await server.restart();
      await expect.poll(() => starts().length, { timeout: 10_000 }).toBe(2);
      expect(starts()).toEqual([
        `Effect UI DevTools: http://127.0.0.1:${port}`,
        `Effect UI DevTools: http://127.0.0.1:${port}`,
      ]);
    } finally {
      await server.close();
    }
  }
);
